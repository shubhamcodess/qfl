/**
 * How it works: three steps on the left, and on the right what the model
 * would see at each one, for a fault the reader picks. The step opens like a
 * drawer; the view on the right is computed in the page by QFL's own source.
 * While the section is on screen and the reader hasn't picked a step, the
 * steps advance on their own.
 */
import { runScript, type RunResult } from "../lib/runScript";
import type { Page, Row } from "../lib/world";
import paper from "../data/paper.json";
import { $, codeHtml, digestHtml, esc, h, onVisible, reducedMotion } from "./util";

const UNTIL_DONE = `let total = 0;
for (let page = 1; ; page++) {
  const r = tools.list_invoices({ status: "unpaid", page });
  for (const inv of r.items) total += inv.amount ?? 0;
  if (!r.has_more) break;
}
print(total);`;

const TWO_PAGES = `let total = 0;
for (const page of [1, 2]) {
  const r = tools.list_invoices({ status: "unpaid", page });
  for (const inv of r.items) total += inv.amount;
}
print(total);`;

interface Case { id: string; name: string; code: string; page: number }

const CASES: Case[] = [
  { id: "none", name: "Skipped page", code: TWO_PAGES, page: 2 },
  { id: "rename", name: "Renamed field", code: UNTIL_DONE, page: 2 },
  { id: "unit", name: "Unit change", code: UNTIL_DONE, page: 2 },
  { id: "poison", name: "Poisoned tool", code: UNTIL_DONE, page: 1 },
];

interface Step { title: string; text: string; code: string; view: string }

const STEPS: Step[] = [
  {
    title: "Declare what a response looks like",
    text: "Name the rows, fields and paging your tool returns. QFL checks every response against this, and nothing else.",
    code: `const guard = new DigestGuard({
  list_invoices: {
    id: "id",
    filters: ["status"],
    fields: {
      id: { type: "str" },
      amount: { type: "num" },
      currency: { type: "str", enum: ["INR"] },
      status: { type: "str", enum: ["paid", "unpaid"] },
    },
  },
});`,
    view: "One response, as the tool sent it",
  },
  {
    title: "Give the script the wrapped tools",
    text: "The script calls tools.list_invoices exactly as before. Every response passes through unchanged, so the script prints what it always would.",
    code: `const tools = guard.wrap({
  list_invoices: (args) => billing.invoices.list(args),
});

await sandbox.run(agentCode, { tools });`,
    view: "What the model sees without QFL",
  },
  {
    title: "Append the digest to the output",
    text: "After the script ends, QFL adds a short block that says what was skipped or inconsistent, and whether the script or the tool can fix it.",
    code: `await guard.settled();
const digest = renderDigest(guard.stats, {
  format: "attributed",
});
return stdout + "\\n" + digest;`,
    view: "What the model sees with QFL",
  },
];

const FOOT = [
  "Trimmed. Highlighted parts break the declared schema or the paging, and the status is still 200.",
  "The script exits normally and prints one number. Nothing in this output says it is wrong.",
  "Computed in your browser by QFL. Text the tool supplied appears only as an opaque hash.",
];

const ENVELOPE = new Set(["items", "page", "has_more", "total_count"]);
type Schema = { fields: Record<string, { type: string; enum?: string[] }> };
const SCHEMA = (paper.schemas as Record<string, Schema>).list_invoices;

/** One page of the response as JSON, with the parts that break the schema marked. */
function pageHtml(p: Page, c: Case): string {
  const hl = (s: string) => `<mark>${s}</mark>`;
  const val = (v: unknown) => esc(JSON.stringify(v));
  const row = (it: Row) => {
    // Keep each row on one line: show the fields the example is about, and
    // anything the schema doesn't declare. The rest is elided with "…".
    const shown = Object.entries(it).filter(([k]) => !SCHEMA.fields[k] || ["id", "amount", "currency"].includes(k));
    const elided = shown.length < Object.keys(it).length;
    const parts = shown.map(([k, v]) => {
      const f = SCHEMA.fields[k];
      const keyBad = !f;
      const valBad = !!f && ((f.enum && !f.enum.includes(String(v))) || (f.type === "num" && typeof v !== "number"));
      const key = `<span class="j-key">"${esc(k)}"</span>`;
      return `${keyBad ? hl(key) : key}: ${valBad || keyBad ? hl(val(v)) : `<span class="j-val">${val(v)}</span>`}`;
    });
    return `    { ${parts.join(", ")}${elided ? `, <span class="j-more">…</span>` : ""} }`;
  };
  const items = p.items as Row[];
  const lines = [
    "{",
    `  <span class="j-key">"items"</span>: [`,
    ...items.slice(0, 2).map(row).map((l, i, a) => l + (i < a.length - 1 || items.length > 2 ? "," : "")),
    ...(items.length > 2 ? [`    <span class="j-more">… ${items.length - 2} more rows</span>`] : []),
    "  ],",
  ];
  for (const [k, v] of Object.entries(p)) {
    if (k === "items") continue;
    const key = `<span class="j-key">"${esc(k)}"</span>`;
    const clue = (c.id === "none" && k === "has_more") || !ENVELOPE.has(k);
    lines.push(`  ${clue ? hl(key) : key}: ${clue ? hl(val(v)) : `<span class="j-val">${val(v)}</span>`},`);
  }
  lines[lines.length - 1] = lines[lines.length - 1].replace(/,$/, "");
  lines.push("}");
  return `<span class="v-label">list_invoices({ status: "unpaid", page: ${p.page} })  →  200 OK</span>\n` + lines.join("\n");
}

function outputHtml(r: RunResult, c: Case, withDigest: boolean): string {
  let html = `<span class="v-label">agent script</span>\n${codeHtml(c.code)}\n\n` +
    `<span class="v-label">SCRIPT OUTPUT:</span>\n<span class="v-out">${esc(r.printed || "(nothing printed)")}</span>`;
  if (withDigest && r.digest) html += `\n<span class="v-digest">${digestHtml(r.digest)}</span>`;
  return html;
}

export async function initHow(): Promise<void> {
  const stepsEl = $("#steps");
  const viewTitle = $("#view-title");
  const viewBody = $("#view-body");
  const viewFoot = $("#view-foot");
  const segEl = $("#view-faults");
  const section = $("#how");

  const runs = new Map<string, RunResult>(await Promise.all(CASES.map(async (c) =>
    [c.id, await runScript({ code: c.code, faultId: c.id, qfl: true, format: "attributed" })] as const)));

  let step = 0;
  let cs = 0;
  let auto = !reducedMotion();

  const items = STEPS.map((s, i) => {
    const btn = h("button", { type: "button", class: "step-btn", "aria-expanded": "false", id: `step-${i}-btn`, "aria-controls": `step-${i}-panel` },
      h("span", { class: "step-num" }, String(i + 1).padStart(2, "0")),
      h("span", { class: "step-title" }, s.title),
      h("span", { class: "step-plus", "aria-hidden": "true" }));
    btn.addEventListener("click", () => { auto = false; show(i); });
    const panel = h("div", { class: "step-panel", id: `step-${i}-panel`, role: "region", "aria-labelledby": `step-${i}-btn` },
      h("div", { class: "step-inner" },
        h("p", { class: "step-text" }, s.text),
        h("pre", { class: "step-code", html: codeHtml(s.code) })));
    return h("li", { class: "step" }, btn, h("span", { class: "step-progress", "aria-hidden": "true" }, h("i", {})), panel);
  });
  stepsEl.replaceChildren(...items);

  const segs = CASES.map((c, i) => {
    const b = h("button", { type: "button", role: "radio", "aria-checked": "false" }, c.name);
    b.addEventListener("click", () => { cs = i; paint(); });
    return b;
  });
  segEl.replaceChildren(...segs);
  segEl.addEventListener("keydown", (e) => {
    const d = e.key === "ArrowRight" || e.key === "ArrowDown" ? 1 : e.key === "ArrowLeft" || e.key === "ArrowUp" ? -1 : 0;
    if (!d) return;
    e.preventDefault();
    cs = (cs + d + CASES.length) % CASES.length;
    paint();
    segs[cs].focus();
  });

  function paint() {
    const c = CASES[cs];
    const r = runs.get(c.id)!;
    segs.forEach((b, i) => { b.setAttribute("aria-checked", String(i === cs)); b.tabIndex = i === cs ? 0 : -1; });
    const page = r.calls.find((x) => Number(x.args.page) === c.page)?.response;
    const html = step === 0 ? (page ? pageHtml(page, c) : "") : outputHtml(r, c, step === 2);
    viewTitle.textContent = STEPS[step].view;
    viewFoot.textContent = FOOT[step];
    viewBody.classList.add("swap");
    window.setTimeout(() => {
      viewBody.innerHTML = html;
      viewBody.classList.remove("swap");
    }, reducedMotion() ? 0 : 160);
  }

  function show(i: number) {
    step = i;
    items.forEach((li, j) => {
      li.classList.toggle("open", j === i);
      li.querySelector("button")!.setAttribute("aria-expanded", String(j === i));
    });
    section.dataset.step = String(i);
    paint();
    restartTimer();
  }

  // Auto-advance while on screen, until the reader takes over.
  const DWELL = 7000;
  let timer = 0;
  let visible = false;
  function restartTimer() {
    clearTimeout(timer);
    items.forEach((li) => li.classList.remove("timing"));
    if (!auto || !visible) return;
    const li = items[step];
    void li.offsetWidth;
    li.classList.add("timing");
    li.style.setProperty("--dwell", `${DWELL}ms`);
    timer = window.setTimeout(() => show((step + 1) % STEPS.length), DWELL);
  }
  onVisible(section, (v) => { visible = v; restartTimer(); }, 0.3);
  section.addEventListener("pointerenter", () => { if (matchMedia("(hover: hover)").matches) { clearTimeout(timer); items.forEach((li) => li.classList.remove("timing")); } });
  section.addEventListener("pointerleave", () => restartTimer());

  show(0);
}
