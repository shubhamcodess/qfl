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
  u.hash = "demo";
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
    key_label: "QFL site demo",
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

export interface ModelInfo { id: string; name: string; prompt: number; completion: number }

/** Public model list; no key needed. Cheapest capable models first. */
export async function listModels(): Promise<ModelInfo[]> {
  const res = await fetch(`${API}/models`);
  if (!res.ok) throw new Error(`OpenRouter returned ${res.status}`);
  const { data } = (await res.json()) as { data: { id: string; name: string; pricing?: { prompt?: string; completion?: string } }[] };
  return data
    .map((m) => ({ id: m.id, name: m.name, prompt: Number(m.pricing?.prompt ?? NaN), completion: Number(m.pricing?.completion ?? NaN) }))
    .filter((m) => Number.isFinite(m.prompt) && m.prompt >= 0);
}

/** Small open models first, as in the paper, then common low-cost ones. */
export const PREFERRED = [
  "qwen/qwen3-8b", "qwen/qwen3-14b", "google/gemma-3-12b-it", "meta-llama/llama-3.3-70b-instruct",
  "mistralai/mistral-small-3.2-24b-instruct", "openai/gpt-4o-mini",
];

export interface ChatMessage { role: "system" | "user" | "assistant"; content: string }

export async function chat(key: string, model: string, messages: ChatMessage[], signal?: AbortSignal): Promise<string> {
  const res = await fetch(`${API}/chat/completions`, {
    method: "POST",
    signal,
    headers: {
      Authorization: `Bearer ${key}`,
      "Content-Type": "application/json",
      "HTTP-Referer": location.origin,
      "X-Title": "QFL live demo",
    },
    body: JSON.stringify({ model, messages, temperature: 0, max_tokens: 1200 }),
  });
  if (res.status === 401) throw new Error("OpenRouter did not accept this key. Connect again or paste another key.");
  if (res.status === 402) throw new Error("This OpenRouter key has run out of credit.");
  if (!res.ok) throw new Error(`OpenRouter returned ${res.status}: ${(await res.text()).slice(0, 200)}`);
  const body = (await res.json()) as { choices?: { message?: { content?: string } }[] };
  return body.choices?.[0]?.message?.content ?? "";
}
