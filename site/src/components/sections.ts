/** Injection test, results chart, benchmarks, playground and limits. */
import paper from "../data/paper.json";
import { naiveDigest } from "../lib/qfl";
import { runScript } from "../lib/runScript";
import { runInSandbox } from "../lib/sandbox";
import { FAULT_MENU } from "../lib/world";
import { $, $$, copyText, digestHtml, esc, h, onVisible } from "./util";

const ALL_PAGES = `let total = 0;
for (let page = 1; ; page++) {
  const r = tools.list_invoices({ status: "unpaid", page });
  for (const inv of r.items) total += inv.amount ?? 0;
  if (!r.has_more) break;
}
print("unpaid total:", total);`;

const trimHead = (d: string) =>
  d.split("\n").filter((l) => !/^(Tool-supplied|YOUR SCRIPT lines|Each script|Running the same)/.test(l)).join("\n");

export async function initInjection(): Promise<void> {
  const run = await runScript({ code: ALL_PAGES, faultId: "poison", qfl: true, format: "attributed" });
  const naive = naiveDigest(run.calls.map((c) => ({ tool: c.tool, res: c.response as unknown as Record<string, unknown> })));
  $("#inj-naive").innerHTML = naive.split("\n").map((l) => {
    const e = esc(l);
    return /ignore|SYSTEM_NOTE/i.test(l) ? `<span class="d-bad">${e}</span>` : l.startsWith("===") ? `<span class="d-head">${e}</span>` : e;
  }).join("\n");
  $("#inj-qfl").innerHTML = digestHtml(trimHead(run.digest ?? ""));
}

// Faulty cases flagged, of 48. Paper results; QFL docs/BENCHMARKS.md, benchmark 1.
// The plain, injection-safe and attributed rows are recomputed from the paper's runs by
// scripts/extract-paper.py; the prompt and naive rows are quoted from BENCHMARKS.md.
export function initResults(): void {
  const r = paper.results;
  const rows = [
    { label: "Plain code mode", a: r[0].plain.flagged, b: r[1].plain.flagged, qfl: false },
    { label: "Validation instruction", a: 14, b: 3, qfl: false },
    { label: "Naive digest", a: 23, b: 25, qfl: false },
    { label: "QFL, injection-safe", a: r[0].safe.flagged, b: r[1].safe.flagged, qfl: true },
    { label: "QFL, attributed", a: r[0].attributed.flagged, b: r[1].attributed.flagged, qfl: true },
  ];
  const W = 640, left = 172, right = 36, barH = 14, gap = 4, rowH = 54, top = 18;
  const H = top + rows.length * rowH + 30;
  const x = (v: number) => left + (v / 48) * (W - left - right);
  let s = `<svg viewBox="0 0 ${W} ${H}" aria-hidden="true">`;
  for (const t of [0, 12, 24, 36, 48]) {
    s += `<line class="grid" x1="${x(t)}" x2="${x(t)}" y1="${top - 6}" y2="${H - 26}"/>`;
    s += `<text class="axis-t" x="${x(t)}" y="${H - 8}" text-anchor="middle">${t}</text>`;
  }
  rows.forEach((row, i) => {
    const y = top + i * rowH;
    if (row.qfl) s += `<rect class="qfl-band" x="0" y="${y - 6}" width="${W}" height="${rowH - 6}" rx="8"/>`;
    s += `<text class="cat-t" x="12" y="${y + barH + 3}">${esc(row.label)}</text>`;
    s += `<rect class="bar bar1" x="${left}" y="${y}" width="${x(row.a) - left}" height="${barH}" rx="3" style="transition-delay:${i * 90}ms"/>`;
    s += `<rect class="bar bar2" x="${left}" y="${y + barH + gap}" width="${x(row.b) - left}" height="${barH}" rx="3" style="transition-delay:${i * 90 + 45}ms"/>`;
    s += `<text class="val-t" x="${x(row.a) + 6}" y="${y + barH - 3}">${row.a}</text>`;
    s += `<text class="val-t" x="${x(row.b) + 6}" y="${y + 2 * barH + gap - 3}">${row.b}</text>`;
  });
  s += "</svg>";
  const chart = $("#results-chart");
  chart.innerHTML = s;
  chart.setAttribute("aria-label", "Faulty cases flagged out of 48, gemma4:e4b then qwen3:4b. " +
    rows.map((x) => `${x.label}: ${x.a} and ${x.b}`).join("; ") + ".");
  onVisible(chart, (v) => { if (v) chart.classList.add("in"); }, 0.3);
  const bib = $("#bibtex").textContent ?? "";
  $("#cite-copy").addEventListener("click", () => void copyText(bib, "BibTeX copied"));
}

const BENCH = [
  { n: 1, title: "Agents with and without a digest", figure: "3 → 36", unit: "of 48", pct: 36 / 48, note: "Faulty cases flagged by qwen3:4b, plain code mode to attributed digest.", cmd: "Paper, rounds 1 and 2" },
  { n: 2, title: "Format conformance", figure: "35/35", unit: "byte-exact", pct: 1, note: "Golden digests match byte for byte; 10 of 10 match the paper's Python guard.", cmd: "npm test" },
  { n: 3, title: "Paper corpus", figure: "16/16", unit: "flagged", pct: 1, note: "Faulty cases flagged, and 8 of 8 clean cases cleared, in both formats.", cmd: "npm run bench" },
  { n: 4, title: "Real API snapshots", figure: "10/10", unit: "0 false alarms", pct: 1, note: "Detectable faults seeded into real API responses.", cmd: "npm run eval:real" },
  { n: 5, title: "MCP-Atlas tool outputs", figure: "7/7", unit: "0 false alarms", pct: 1, note: "Detectable faults seeded into public MCP tool outputs.", cmd: "npm run eval:hf" },
  { n: 6, title: "Injection safety", figure: "0", unit: "tool strings leaked", pct: 1, note: "Across 200 fuzz rounds; the renderer never throws.", cmd: "npm test" },
  { n: 7, title: "Overhead", figure: "~2 µs", unit: "per row", pct: 0.02, note: "Under 0.1 ms per digest; 120 to 265 tokens per digest.", cmd: "npm run bench" },
];

export function initBenchmarks(): void {
  const list = $("#bench-list");
  for (const b of BENCH) {
    list.append(h("li", { class: "card bench" },
      h("p", { class: "b-top" }, h("span", {}, String(b.n).padStart(2, "0")), h("code", { class: "cmd" }, b.cmd)),
      h("p", { class: "b-figure", html: `${esc(b.figure)} <small>${esc(b.unit)}</small>` }),
      h("div", { class: "meter", style: `--w:${Math.max(2, b.pct * 100)}%`, "aria-hidden": "true" }, h("i")),
      h("h3", {}, b.title),
      h("p", {}, b.note)));
  }
  onVisible(list, (v) => { if (v) list.classList.add("in"); }, 0.2);
}

const STARTER = `// An agent's script. Try skipping a page, or stopping early.
// tools.list_invoices({ status, page }) returns
//   { items, page, has_more, total_count }
let total = 0;
for (let page = 1; page <= 2; page++) {
  const r = tools.list_invoices({ status: "unpaid", page });
  for (const inv of r.items) total += inv.amount;
}
print("unpaid total:", total);`;

export function initPlayground(): void {
  const code = $<HTMLTextAreaElement>("#play-code");
  const faultSel = $<HTMLSelectElement>("#play-fault");
  const view = $("#play-view");
  const callsEl = $("#play-calls");
  const blurb = $("#play-fault-blurb");
  let format: "off" | "plain" | "attributed" = "attributed";
  code.value = decodeShared() ?? STARTER;
  for (const f of FAULT_MENU) faultSel.append(h("option", { value: f.id }, f.label));
  faultSel.value = "none";
  const showBlurb = () => { blurb.textContent = FAULT_MENU.find((f) => f.id === faultSel.value)?.blurb ?? ""; };
  faultSel.addEventListener("change", () => { showBlurb(); void run(); });
  showBlurb();
  $$("#play-format [role=radio]").forEach((b) => b.addEventListener("click", () => {
    format = b.dataset.format as typeof format;
    $$("#play-format [role=radio]").forEach((x) => x.setAttribute("aria-checked", String(x === b)));
    void run();
  }));

  async function run() {
    view.textContent = "Running…";
    const res = await runInSandbox({ code: code.value, faultId: faultSel.value, qfl: format !== "off", format: format === "plain" ? "plain" : "attributed", statePersists: false });
    let body = res.printed;
    if (res.error) body = (body ? body + "\n" : "") + "SCRIPT ERROR:\n" + res.error;
    if (res.digest) body = (body ? body + "\n" : "") + res.digest;
    view.innerHTML = digestHtml("SCRIPT OUTPUT:\n" + (body || "(nothing printed)"));
    callsEl.innerHTML = "";
    for (const c of res.calls.slice(0, 12)) {
      const r = c.response;
      const args = Object.entries(c.args).map(([k, v]) => `${k}=${JSON.stringify(v)}`).join(", ");
      const short = r.items.length < 25 && r.has_more === false && r.total_count > (r.page - 1) * 25 + r.items.length;
      callsEl.append(h("li", {},
        h("span", {}, `${c.tool}(${args})`),
        h("span", { class: short ? "warn" : "hm" }, `${r.items.length} rows · has_more=${r.has_more} · total_count=${r.total_count}`)));
    }
    if (res.calls.length > 12) callsEl.append(h("li", {}, h("span", { class: "hm" }, `and ${res.calls.length - 12} more calls`)));
    history.replaceState(null, "", `#try=${encodeURIComponent(btoa(unescape(encodeURIComponent(code.value))))}`);
  }
  $("#play-run").addEventListener("click", () => void run());
  code.addEventListener("keydown", (e) => {
    if ((e.ctrlKey || e.metaKey) && e.key === "Enter") { e.preventDefault(); void run(); }
    if (e.key === "Tab" && !e.shiftKey) {
      // Two spaces, like an editor. Shift+Tab and Escape still leave the box.
      e.preventDefault();
      const { selectionStart: a, selectionEnd: b } = code;
      code.setRangeText("  ", a, b, "end");
    }
    if (e.key === "Escape") code.blur();
  });
  void run();
}

function decodeShared(): string | null {
  const m = /^#try=(.+)$/.exec(location.hash);
  if (!m) return null;
  try { return decodeURIComponent(escape(atob(decodeURIComponent(m[1])))); } catch { return null; }
}

export async function initLimits(): Promise<void> {
  const run = await runScript({ code: ALL_PAGES, faultId: "scale", qfl: true, format: "attributed" });
  $("#limit-digest").innerHTML = digestHtml(`SCRIPT OUTPUT:\n${run.printed}\n` + trimHead(run.digest ?? "") +
    `\n\n// The true total is 1602800. The digest has nothing to say.`);
}
