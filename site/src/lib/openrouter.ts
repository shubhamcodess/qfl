/**
 * Live agent through OpenRouter, with the visitor's own key. The key stays in
 * this browser (sessionStorage) and is sent only to openrouter.ai. Nothing is
 * stored on any server of ours: the site is static.
 *
 * Connect uses OpenRouter's OAuth PKCE flow, which creates a key with a spending
 * limit for this site. Pasting an existing key also works.
 */
const API = "https://openrouter.ai/api/v1";
const KEY = "qfl.openrouter.key";
const VERIFIER = "qfl.openrouter.verifier";
export const KEY_LIMIT_USD = 1;

export function storedKey(): string | null {
  return sessionStorage.getItem(KEY);
}
export function saveKey(k: string): void {
  sessionStorage.setItem(KEY, k.trim());
}
export function forgetKey(): void {
  sessionStorage.removeItem(KEY);
}

const b64url = (buf: ArrayBuffer | Uint8Array) =>
  btoa(String.fromCharCode(...new Uint8Array(buf))).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");

function callbackUrl(): string {
  const u = new URL(location.href);
  u.search = "";
  u.hash = "playground";
  return u.toString();
}

/** Send the visitor to OpenRouter to approve a key for this site. */
export async function connect(): Promise<void> {
  const verifier = b64url(crypto.getRandomValues(new Uint8Array(32)));
  sessionStorage.setItem(VERIFIER, verifier);
  const challenge = b64url(await crypto.subtle.digest("SHA-256", new TextEncoder().encode(verifier)));
  const q = new URLSearchParams({
    callback_url: callbackUrl(),
    code_challenge: challenge,
    code_challenge_method: "S256",
    limit: String(KEY_LIMIT_USD),
    key_label: "qfl site demo",
  });
  location.assign(`https://openrouter.ai/auth?${q}`);
}

/** On return from OpenRouter, trade the one-time code for a key. */
export async function finishConnect(): Promise<"connected" | "none" | "failed"> {
  const u = new URL(location.href);
  const code = u.searchParams.get("code");
  if (!code) return "none";
  u.searchParams.delete("code");
  history.replaceState(null, "", u.toString());
  const verifier = sessionStorage.getItem(VERIFIER);
  sessionStorage.removeItem(VERIFIER);
  if (!verifier) return "failed";
  try {
    const res = await fetch(`${API}/auth/keys`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ code, code_verifier: verifier, code_challenge_method: "S256" }),
    });
    if (!res.ok) return "failed";
    const { key } = (await res.json()) as { key?: string };
    if (!key) return "failed";
    saveKey(key);
    return "connected";
  } catch {
    return "failed";
  }
}

/**
 * The demo runs only on OpenRouter's free models, so a visitor's key is never
 * charged. Free models have platform limits of 20 requests a minute and, on an
 * account that has bought less than 10 credits, 50 a day. The page spaces its
 * calls out and caps how many runs one visit can make, so a visitor's key
 * stays well inside both.
 */
export const RUNS_PER_VISIT = 3;
const MIN_GAP_MS = 3500; // at most about 17 calls a minute
const RUNS = "qfl.openrouter.runs";

export function runsLeft(): number {
  return Math.max(0, RUNS_PER_VISIT - Number(sessionStorage.getItem(RUNS) ?? 0));
}
export function useRun(): void {
  sessionStorage.setItem(RUNS, String(RUNS_PER_VISIT - runsLeft() + 1));
}

/** Families that write good code in the paper's setting, best first. */
const FREE_RANK = [
  "qwen/qwen3-coder", "qwen/qwen3", "openai/gpt-oss", "meta-llama/llama-3.3-70b", "deepseek/deepseek",
  "google/gemma-3", "mistralai/mistral-small", "meta-llama/llama", "google/gemma", "mistralai/",
];
/** OpenRouter's own router, which falls back only to other free models. */
export const FREE_ROUTER = "openrouter/free";

interface RawModel { id: string; name: string; context_length?: number; pricing?: { prompt?: string; completion?: string } }

/** The free models on OpenRouter right now, best suited first. The list is public; no key needed. */
export async function freeModels(): Promise<{ id: string; name: string }[]> {
  const res = await fetch(`${API}/models`);
  if (!res.ok) throw new Error(`OpenRouter returned ${res.status}`);
  const { data } = (await res.json()) as { data: RawModel[] };
  const rank = (id: string) => {
    const i = FREE_RANK.findIndex((p) => id.startsWith(p));
    return i < 0 ? FREE_RANK.length : i;
  };
  return data
    .filter((m) => m.id.endsWith(":free") && Number(m.pricing?.prompt) === 0 && Number(m.pricing?.completion) === 0)
    .filter((m) => (m.context_length ?? 0) >= 8000)
    .sort((a, b) => rank(a.id) - rank(b.id) || (b.context_length ?? 0) - (a.context_length ?? 0))
    .map((m) => ({ id: m.id, name: m.name }));
}

export interface ChatMessage { role: "system" | "user" | "assistant"; content: string }
export interface ChatReply { text: string; model: string }

let lastCall = 0;
const sleep = (ms: number, signal?: AbortSignal) => new Promise<void>((resolve, reject) => {
  const t = setTimeout(resolve, ms);
  signal?.addEventListener("abort", () => { clearTimeout(t); reject(new DOMException("Aborted", "AbortError")); }, { once: true });
});

/**
 * One chat call on free models. models is tried in order: OpenRouter moves to
 * the next one when a model is rate-limited or unavailable. Calls are spaced
 * out, and one 429 is retried after the wait OpenRouter asks for.
 */
export async function chat(key: string, models: string[], messages: ChatMessage[], signal?: AbortSignal): Promise<ChatReply> {
  let list = [...new Set([...models.slice(0, 2), FREE_ROUTER])];
  for (let attempt = 0; ; attempt++) {
    const wait = lastCall + MIN_GAP_MS - Date.now();
    if (wait > 0) await sleep(wait, signal);
    lastCall = Date.now();
    const res = await fetch(`${API}/chat/completions`, {
      method: "POST",
      signal,
      headers: {
        Authorization: `Bearer ${key}`,
        "Content-Type": "application/json",
        "HTTP-Referer": location.origin,
        "X-Title": "qfl live demo",
      },
      body: JSON.stringify({ model: list[0], models: list, messages, temperature: 0, max_tokens: 1200 }),
    });
    // If this account's API turns down the fallback list, ask for the first model alone.
    if (res.status === 400 && attempt === 0 && list.length > 1) { list = [list[0]]; continue; }
    if (res.status === 429 && attempt < 2) {
      const reset = Number(res.headers.get("X-RateLimit-Reset"));
      const ms = Number.isFinite(reset) && reset > Date.now() ? reset - Date.now() : 20_000;
      if (ms <= 65_000) { await sleep(ms, signal); continue; }
    }
    if (res.status === 401) throw new Error("OpenRouter did not accept this key. Check it and paste it again.");
    if (res.status === 402) throw new Error("OpenRouter says this account's balance is below zero, so even free models are paused. Add credit on openrouter.ai, or use another key.");
    if (res.status === 429) throw new Error("OpenRouter's free models are at their limit for this key right now (20 calls a minute, and 50 a day on a new account). Try again later.");
    const body = (await res.json().catch(() => null)) as null | {
      model?: string;
      choices?: { message?: { content?: string } }[];
      error?: { message?: string };
    };
    if (res.status === 404 && /data policy|endpoints/i.test(body?.error?.message ?? "")) {
      throw new Error("Your OpenRouter privacy settings block free models. Allow free model endpoints at openrouter.ai/settings/privacy, then run again.");
    }
    if (!res.ok || !body) throw new Error(`OpenRouter returned ${res.status}${body?.error?.message ? `: ${body.error.message.slice(0, 200)}` : ""}`);
    if (body.error?.message) throw new Error(`OpenRouter: ${body.error.message.slice(0, 200)}`);
    return { text: body.choices?.[0]?.message?.content ?? "", model: body.model ?? list[0] };
  }
}
