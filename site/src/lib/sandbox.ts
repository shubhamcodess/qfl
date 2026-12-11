import type { RunRequest, RunResult } from "./runScript";

const TIMEOUT_MS = 2000;

/** Run a script in a fresh worker that is stopped after two seconds. */
export function runInSandbox(req: RunRequest): Promise<RunResult> {
  return new Promise((resolve) => {
    const w = new Worker(new URL("./sandbox.worker.ts", import.meta.url), { type: "module" });
    const timer = setTimeout(() => {
      w.terminate();
      resolve({ printed: "", error: `TimeoutError: the script ran longer than ${TIMEOUT_MS / 1000} s and was stopped`, digest: null, calls: [] });
    }, TIMEOUT_MS);
    w.onmessage = (e: MessageEvent<RunResult>) => { clearTimeout(timer); w.terminate(); resolve(e.data); };
    w.onerror = (e) => { clearTimeout(timer); w.terminate(); resolve({ printed: "", error: String(e.message), digest: null, calls: [] }); };
    w.postMessage(req);
  });
}
