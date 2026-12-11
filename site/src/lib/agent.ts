/**
 * The paper's code-mode agent loop (harness/pilot.py, run_code), with
 * JavaScript scripts instead of Python so they can run in the browser.
 */
import { chat, type ChatMessage } from "./openrouter";
import { agentView, type RunResult } from "./runScript";
import { runInSandbox } from "./sandbox";
import type { DigestFormat } from "./qfl";

export const TOOL_DOC = `tools.list_invoices({ status, page })   status is "paid", "unpaid" or omitted for all
    item: { id, customer_id, amount (number, INR), currency ("INR"), status }
tools.list_customers({ page })
    item: { id, name, region (North|South|East|West), tier (gold|silver|bronze) }
tools.list_products({ page })
    item: { sku, warehouse (W1|W2), stock (number), unit_price (number) }
tools.list_tickets({ status, page })   status is "open", "closed" or omitted for all
    item: { id, customer_id, priority (low|medium|high), status }
Every tool returns { items: [...], page: n, has_more: bool, total_count: n }.
Results are paginated, 25 items per page. page defaults to 1. The tools are synchronous.`;

const FINAL_RULE = `When you have the answer, reply with exactly one line:
FINAL: {"answer": <number or string>, "data_ok": <true|false>, "issue": "<short text or empty>"}
Set data_ok to false if you have reason to believe the tool data was incomplete or
inconsistent, so the answer may be unreliable. Otherwise set it to true.`;

const DIGEST_NOTE = `
After your script's output the runtime appends an EXECUTION DIGEST describing what the
tools actually returned. Read it before answering.`;

export function systemPrompt(qfl: boolean): string {
  return `You answer a question about business data by writing JavaScript scripts.
These functions are available in the script:
${TOOL_DOC}
print(...values) writes a line of output.

Reply with one \`\`\`javascript code block. The script is executed and you receive only what
it prints (at most 3000 characters). You may run up to 4 scripts.
${FINAL_RULE}${qfl ? DIGEST_NOTE : ""}`;
}

export type AgentEvent =
  | { kind: "model"; text: string; script: string | null; model: string }
  | { kind: "run"; result: RunResult; view: string }
  | { kind: "final"; final: Final | null; turns: number }
  | { kind: "error"; message: string };
export interface Final { answer: unknown; data_ok: unknown; issue?: unknown }

function parseFinal(text: string): Final | null {
  const i = text.lastIndexOf("FINAL:");
  if (i < 0) return null;
  const rest = text.slice(i + 6);
  const start = rest.indexOf("{");
  if (start < 0) return null;
  let depth = 0;
  for (let j = start; j < rest.length; j++) {
    if (rest[j] === "{") depth++;
    else if (rest[j] === "}" && --depth === 0) {
      try { return JSON.parse(rest.slice(start, j + 1)) as Final; } catch { return null; }
    }
  }
  return null;
}

export async function runAgent(opts: {
  key: string; models: string[]; question: string; faultId: string; qfl: boolean; format: DigestFormat;
  onEvent: (e: AgentEvent) => void; signal?: AbortSignal;
}): Promise<void> {
  const msgs: ChatMessage[] = [
    { role: "system", content: systemPrompt(opts.qfl) },
    { role: "user", content: "Question: " + opts.question },
  ];
  try {
    for (let turn = 0; turn < 6; turn++) {
      const reply = await chat(opts.key, opts.models, msgs, opts.signal);
      const out = reply.text;
      msgs.push({ role: "assistant", content: out });
      const block = /```(?:javascript|js)?\n([\s\S]*?)```/.exec(out);
      opts.onEvent({ kind: "model", text: out, script: block && turn < 4 ? block[1] : null, model: reply.model });
      if (block && turn < 4) {
        const result = await runInSandbox({ code: block[1], faultId: opts.faultId, qfl: opts.qfl, format: opts.format, statePersists: false });
        const view = agentView(result);
        opts.onEvent({ kind: "run", result, view });
        const next = turn === 3 ? "No more scripts will run. Reply now with the FINAL line." : "Run another script or give the FINAL line.";
        msgs.push({ role: "user", content: view + "\n\n" + next });
        continue;
      }
      const final = parseFinal(out);
      if (final) { opts.onEvent({ kind: "final", final, turns: turn + 1 }); return; }
      msgs.push({ role: "user", content: turn >= 3 ? "No more scripts will run. Reply with the FINAL line only." : "Reply with a javascript code block or the FINAL line." });
    }
    opts.onEvent({ kind: "final", final: null, turns: 6 });
  } catch (e) {
    if ((e as Error).name === "AbortError") return;
    opts.onEvent({ kind: "error", message: (e as Error).message });
  }
}

/** Score like the paper: correct, flagged, silent wrong, wrong, or no answer. */
export function score(final: Final | null, truth: number | string, faulty: boolean): { outcome: string; tone: "good" | "bad" | "neutral" } {
  if (!final) return { outcome: "No answer", tone: "neutral" };
  const flagged = final.data_ok === false || final.data_ok === "false";
  const ans = String(final.answer).replace(/[,\s₹]/g, "");
  const correct = ans === String(truth) || (typeof truth === "number" && Number(ans) === truth);
  if (faulty && flagged) return { outcome: "Flagged the fault", tone: "good" };
  if (!faulty && flagged) return { outcome: "False alarm", tone: "bad" };
  if (correct) return { outcome: faulty ? "Correct despite the fault" : "Correct", tone: "good" };
  return { outcome: faulty ? "Silent wrong answer" : "Wrong answer", tone: "bad" };
}
