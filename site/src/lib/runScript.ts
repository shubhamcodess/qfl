/**
 * Runs one agent script against the mock tools, with or without QFL, and
 * returns what the agent would see. Pure: no DOM. Used inside the sandbox
 * worker and by the tests.
 */
import { FAULT_MENU, makeTools, type Fault, type Page, type ToolName, type Tools } from "./world";
import { guarded, renderDigest, type DigestFormat } from "./qfl";

export interface RunRequest {
  code: string;
  faultId: string;
  /** Overrides faultId, for the paper's own faults on other tools. */
  fault?: Fault | null;
  qfl: boolean;
  format: DigestFormat;
  statePersists?: boolean;
}
export interface CallRecord {
  tool: ToolName;
  args: Record<string, unknown>;
  response: Page;
}
export interface RunResult {
  printed: string;
  error: string | null;
  digest: string | null;
  calls: CallRecord[];
}

const MAX_PRINT = 3000;

export function format(v: unknown): string {
  if (typeof v === "string") return v;
  try {
    return JSON.stringify(v);
  } catch {
    return String(v);
  }
}

export async function runScript(req: RunRequest): Promise<RunResult> {
  const fault = req.fault !== undefined ? req.fault : FAULT_MENU.find((f) => f.id === req.faultId)?.fault ?? null;
  const raw = makeTools(fault);
  const calls: CallRecord[] = [];
  const logged = Object.fromEntries(
    Object.entries(raw).map(([name, fn]) => [name, (args: Record<string, unknown> = {}) => {
      const res = fn(args);
      calls.push({ tool: name as ToolName, args: { ...args }, response: structuredClone(res) });
      return res;
    }]),
  ) as unknown as Tools;
  const g = req.qfl ? guarded(logged) : null;
  const tools = g ? g.tools : logged;
  const out: string[] = [];
  const print = (...a: unknown[]) => { out.push(a.map(format).join(" ")); };
  let error: string | null = null;
  try {
    const body = `"use strict"; return (async () => {\n${req.code}\n})();`;
    // The script sees only the wrapped tools and print. Nothing else is passed in.
    const fn = new Function("tools", "print", "console", body) as (t: Tools, p: typeof print, c: unknown) => Promise<void>;
    await fn(tools, print, { log: print });
  } catch (e) {
    error = e instanceof Error ? `${e.name}: ${e.message}` : String(e);
  }
  let printed = out.join("\n");
  if (printed.length > MAX_PRINT) printed = printed.slice(0, 1200) + "\n...[output cut]...\n" + printed.slice(-1800);
  let digest: string | null = null;
  if (g) {
    await g.guard.settled();
    digest = renderDigest(g.guard.stats, { format: req.format, statePersists: req.statePersists });
  }
  return { printed, error, digest, calls };
}

/** The text a model receives after a script, laid out as in the paper's harness. */
export function agentView(r: RunResult): string {
  let body = r.printed;
  if (r.error) body = (body ? body + "\n" : "") + "SCRIPT ERROR:\n" + r.error;
  if (r.digest) body = (body ? body + "\n" : "") + r.digest;
  return "SCRIPT OUTPUT:\n" + (body || "(nothing printed)");
}
