import { test } from "node:test";
import assert from "node:assert/strict";
import { chat, freeModels, FREE_ROUTER } from "../src/lib/openrouter";

// The client reads location.origin for OpenRouter's referer header.
(globalThis as { location?: unknown }).location = { origin: "https://example.test" };

type Call = { url: string; body: Record<string, unknown> | null };
function mockFetch(responses: (() => Response)[]): Call[] {
  const calls: Call[] = [];
  globalThis.fetch = (async (url: string, init?: RequestInit) => {
    calls.push({ url: String(url), body: init?.body ? JSON.parse(String(init.body)) : null });
    const next = responses.shift();
    if (!next) throw new Error("unexpected fetch");
    return next();
  }) as typeof fetch;
  return calls;
}
const json = (status: number, body: unknown, headers: Record<string, string> = {}) => () =>
  new Response(JSON.stringify(body), { status, headers: { "Content-Type": "application/json", ...headers } });

test("freeModels keeps only free models and ranks code-capable families first", async () => {
  mockFetch([json(200, { data: [
    { id: "openai/gpt-4o-mini", name: "paid", context_length: 128000, pricing: { prompt: "0.00000015", completion: "0.0000006" } },
    { id: "google/gemma-3-12b-it:free", name: "Gemma", context_length: 32000, pricing: { prompt: "0", completion: "0" } },
    { id: "tiny/model:free", name: "Tiny", context_length: 4000, pricing: { prompt: "0", completion: "0" } },
    { id: "qwen/qwen3-14b:free", name: "Qwen", context_length: 40000, pricing: { prompt: "0", completion: "0" } },
    { id: "odd/model:free", name: "Odd", context_length: 64000, pricing: { prompt: "0", completion: "0" } },
  ] })]);
  const ms = await freeModels();
  assert.deepEqual(ms.map((m) => m.id), ["qwen/qwen3-14b:free", "google/gemma-3-12b-it:free", "odd/model:free"]);
});

test("chat sends free models with OpenRouter's free router as the last fallback", async () => {
  const calls = mockFetch([json(200, { model: "qwen/qwen3-14b:free", choices: [{ message: { content: "hi" } }] })]);
  const r = await chat("k", ["qwen/qwen3-14b:free", "google/gemma-3-12b-it:free", "odd/model:free"], [{ role: "user", content: "q" }]);
  assert.deepEqual(r, { text: "hi", model: "qwen/qwen3-14b:free" });
  assert.deepEqual(calls[0].body?.models, ["qwen/qwen3-14b:free", "google/gemma-3-12b-it:free", FREE_ROUTER]);
});

test("chat retries with one model when the fallback list is turned down", async () => {
  const calls = mockFetch([
    json(400, { error: { message: "bad models" } }),
    json(200, { model: "a:free", choices: [{ message: { content: "ok" } }] }),
  ]);
  const r = await chat("k", ["a:free"], [{ role: "user", content: "q" }]);
  assert.equal(r.text, "ok");
  assert.deepEqual(calls[1].body?.models, ["a:free"]);
});

test("chat explains a blocked privacy setting and a bad key in plain words", async () => {
  mockFetch([json(404, { error: { message: "No endpoints found matching your data policy" } })]);
  await assert.rejects(chat("k", ["a:free"], []), /privacy settings/);
  mockFetch([json(401, { error: { message: "No auth" } })]);
  await assert.rejects(chat("k", ["a:free"], []), /did not accept this key/);
});
