/**
 * Figure 1: the same script against the same truncated list, without and with
 * qfl. The tool call, the printed total and the digest are computed here by
 * the library; the two agent replies are written for the figure, and its
 * caption says so.
 */
import { runScript } from "../lib/runScript";
import { TRUTH } from "../lib/world";
import { $, codeHtml, digestHtml, h, inr } from "./util";

const SCRIPT = `let total = 0;
for (let page = 1; ; page++) {
  const r = tools.list_invoices({ status: "unpaid", page });
  for (const inv of r.items) total += inv.amount ?? 0;
  if (!r.has_more) break;
}
print(total);`;

const block = (label: string, body: Node | string, cls = "") =>
  h("div", { class: `f1-block ${cls}` }, h("p", { class: "f1-label" }, label), typeof body === "string" ? h("p", {}, body) : body);

export async function initFigure1(): Promise<void> {
  const run = await runScript({ code: SCRIPT, faultId: "trunc", qfl: true, format: "attributed" });
  const total = Number(run.printed);
  const c = run.calls[0];
  const r = c.response;
  const call = h("p", { class: "f1-call" },
    h("code", {}, `list_invoices({ status: "unpaid", page: 1 })`),
    h("span", { class: "f1-res" }, `200 OK · ${r.items.length} rows · has_more: ${r.has_more} · total_count: ${r.total_count}`));
  const digest = (run.digest ?? "").split("\n")
    .filter((l) => !/^(Tool-supplied|YOUR SCRIPT lines|Running the same)/.test(l)).join("\n");

  const shared = h("div", { class: "f1-shared" },
    block("Question", "What's the total of our unpaid invoices?"),
    block("Agent's script", h("pre", { class: "code", html: codeHtml(SCRIPT) })),
    block("Tool call", call));

  const output = () => h("pre", { class: "code f1-out" }, `SCRIPT OUTPUT:\n${run.printed}`);
  const a = h("div", { class: "f1-col" },
    h("p", { class: "f1-head" }, "(a) Without qfl"),
    block("What the model reads", output()),
    block("Agent", `The total of your unpaid invoices is ${inr(total)}.`, "f1-wrong"),
    h("p", { class: "f1-verdict bad" }, `Wrong. The true total is ${inr(Number(TRUTH.t1))}, and nothing in the output says so.`));
  const b = h("div", { class: "f1-col" },
    h("p", { class: "f1-head" }, "(b) With qfl"),
    block("What the model reads", h("div", {}, output(), h("pre", { class: "code f1-digest", html: digestHtml(digest) }))),
    block("Agent", `The tool sent only ${r.items.length} of ${r.total_count} invoices, so I can't give a reliable total. ${inr(total)} covers the ones I received.`, "f1-right"),
    h("p", { class: "f1-verdict ok" }, "Flagged. The digest names the fault and says it is on the tool's side."));
  $("#fig1-body").replaceChildren(shared, h("div", { class: "f1-cols" }, a, b));
}
