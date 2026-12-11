/// <reference lib="webworker" />
import { runScript, type RunRequest } from "./runScript";

// Scripts get the wrapped tools and print, and no network.
const scope = self as unknown as Record<string, unknown>;
for (const k of ["fetch", "XMLHttpRequest", "WebSocket", "EventSource", "importScripts", "indexedDB", "caches"]) {
  try { scope[k] = undefined; } catch { /* read-only in some browsers */ }
}

self.onmessage = async (e: MessageEvent<RunRequest>) => {
  const result = await runScript(e.data);
  (self as unknown as Worker).postMessage(result);
};
