/**
 * Section 2, the problem: six quiet faults, one large box each, in a carousel
 * moved by the previous and next buttons, the fault names, the arrow keys or
 * a swipe. Each box says what the fault is, shows the three pages the tool
 * returned, what the script printed against the true total, and qfl's line.
 *
 * Every card runs the same careful script against list_invoices with one
 * fault applied, using the paper's seeded data and QFL's own source.
 */
import { runScript, type CallRecord } from "../lib/runScript";
import { TRUTH, WORLD, type Page, type Row } from "../lib/world";
import { $, esc, h, inr, reducedMotion } from "./util";

const SCRIPT = `let total = 0;
for (let page = 1; ; page++) {
  const r = tools.list_invoices({ status: "unpaid", page });
  for (const inv of r.items) total += inv.amount ?? 0;
  if (!r.has_more) break;
}
print(total);`;

interface FaultCopy {
  id: string;
  name: string;
  def: string;
  ghost?: string;
}

const FAULTS: FaultCopy[] = [
  { id: "trunc", name: "Truncated list",
    def: "The first page stops at 10 rows and says there are no more pages. The same response still says 62 invoices exist.",
    ghost: "Never requested. Page 1 said there were no more pages." },
  { id: "empty", name: "Empty success",
    def: "The call succeeds and returns no rows at all, while total_count still reports 62.",
    ghost: "Never requested. Page 1 said there were no more pages." },
  { id: "dup", name: "Duplicated page",
    def: "Page 2 sends the same 25 invoices as page 1. They are counted twice, and 25 other invoices never arrive." },
  { id: "rename", name: "Renamed field",
    def: "From page 2 on, amount is called amount_due. A script that reads amount gets nothing for 37 invoices." },
  { id: "null", name: "Null values",
    def: "Every third amount is null, and a warning sits in the response envelope where no script looks." },
  { id: "unit", name: "Unit change",
    def: "Page 2 switches from rupees to paise. Its amounts are 100 times larger, and only the currency field says so." },
];

const TRUE_TOTAL = Number(TRUTH.t1);
const DECLARED = WORLD.invoices.filter((x) => x.status === "unpaid");
const SHOW = 7;

/** Rows the script could use as they are: delivered once, with a number amount, in rupees. */
function usableRows(calls: CallRecord[]): number {
  const seen = new Set<unknown>();
  let ok = 0;
  for (const c of calls) {
    for (const it of c.response.items as Row[]) {
      if (seen.has(it.id)) continue;
      seen.add(it.id);
      if (typeof it.amount === "number" && it.currency === "INR") ok++;
    }
  }
  return ok;
}

function anomalyLines(digest: string | null): { tag: string; text: string }[] {
  return (digest ?? "").split("\n").filter((l) => l.trimStart().startsWith("!")).map((l) => {
    const t = l.trim().replace(/^!\s*/, "");
    const script = t.startsWith("YOUR SCRIPT");
    const text = t.replace(/^YOUR SCRIPT\s*/, "").replace(/^TOOL:\s*/, "");
    return { tag: script ? "Your script" : "Tool", text: text.charAt(0).toUpperCase() + text.slice(1) };
  });
}

function opaque(text: string): string {
  return esc(text).replace(/&lt;opaque #[0-9a-f]+, \d+ chars&gt;/g,
    (m) => `<span class="opaque" title="A hash of text the tool supplied. qfl never shows the text itself.">${m}</span>`);
}

function pagePanel(id: string, p: number, page: Page | undefined, firstIds: Set<unknown>, ghost?: string): HTMLElement {
  if (!page) {
    return h("div", { class: "pg ghost", "data-at": String(p) },
      h("div", { class: "pg-head" }, h("span", {}, `page ${p}`)),
      h("p", { class: "pg-ghost" }, ghost ?? "Not requested."));
  }
  const items = page.items as Row[];
  const renamed = items.some((it) => !("amount" in it) && "amount_due" in it);
  const dupPage = p > 1 && items.length > 0 && items.every((it) => firstIds.has(it.id));
  const head = h("div", { class: "pg-head" },
    h("span", {}, `page ${p}`),
    h("span", { class: "pg-status" }, `200 · ${items.length} rows`));
  const cols = h("div", { class: "pg-row pg-cols" },
    h("span", {}, "id"),
    h("span", { class: renamed ? "bad" : "" }, renamed ? "amount_due" : "amount"),
    h("span", {}, "currency"));
  const rows = items.slice(0, SHOW).map((it) => {
    const amt = renamed ? it.amount_due : it.amount;
    const badAmt = amt === null || (it.currency !== "INR");
    return h("div", { class: "pg-row" + (dupPage ? " bad-row" : "") },
      h("span", {}, String(it.id)),
      h("span", { class: badAmt ? "bad" : "" }, amt === null ? "null" : Number(amt).toLocaleString("en-IN")),
      h("span", { class: it.currency !== "INR" ? "bad" : "" }, String(it.currency)));
  });
  const body = items.length === 0
    ? [h("p", { class: "pg-empty" }, h("code", {}, "items: []"))]
    : rows;
  const more = items.length > SHOW ? h("p", { class: "pg-more" }, `+ ${items.length - SHOW} more rows`) : h("p", { class: "pg-more" }, "");
  const endedEarly = !page.has_more && items.length < page.total_count && p === 1;
  const foot = h("div", { class: "pg-foot" },
    h("span", { class: endedEarly ? "bad" : "" }, `has_more: ${page.has_more}`),
    h("span", {}, `total_count: ${page.total_count}`));
  const note = dupPage ? h("p", { class: "pg-note" }, "Same ids as page 1") : "";
  return h("div", { class: "pg", "data-at": String(p) }, head, cols, ...body, more, foot, note);
}

/** On phones the three pages sit side by side at full width; these buttons move between them. */
function pageTabs(pages: HTMLElement): HTMLElement {
  const btns = [0, 1, 2].map((i) => {
    const b = h("button", { type: "button", "aria-pressed": String(i === 0) }, `Page ${i + 1}`);
    b.addEventListener("click", () => {
      const el = pages.children[i] as HTMLElement;
      const left = el.getBoundingClientRect().left - pages.getBoundingClientRect().left + pages.scrollLeft;
      pages.scrollTo({ left, behavior: reducedMotion() ? "auto" : "smooth" });
    });
    return b;
  });
  let raf = 0;
  pages.addEventListener("scroll", () => {
    if (raf) return;
    raf = requestAnimationFrame(() => {
      raf = 0;
      const first = pages.children[0] as HTMLElement;
      const stepW = first.getBoundingClientRect().width + 12;
      const at = Math.round(pages.scrollLeft / stepW);
      btns.forEach((b, j) => b.setAttribute("aria-pressed", String(j === at)));
    });
  }, { passive: true });
  return h("div", { class: "pg-tabs", role: "group", "aria-label": "Pages of the response" }, ...btns);
}

async function buildCard(f: FaultCopy, i: number): Promise<HTMLElement> {
  const run = await runScript({ code: SCRIPT, faultId: f.id, qfl: true, format: "attributed" });
  const printed = Number(run.printed);
  const usable = usableRows(run.calls);
  const byPage = new Map(run.calls.map((c) => [Number(c.args.page), c.response]));
  const firstIds = new Set((byPage.get(1)?.items as Row[] | undefined ?? []).map((x) => x.id));
  const diff = printed - TRUE_TOTAL;
  const lines = anomalyLines(run.digest);

  const copy = h("div", { class: "fc-copy" },
    h("p", { class: "fc-num" }, `Fault 2.${i + 1}`),
    h("h3", {}, f.name),
    h("p", { class: "fc-def" }, f.def),
    h("dl", { class: "fc-totals", "data-at": "5" },
      h("div", {}, h("dt", {}, "Script printed"), h("dd", { class: "wrong" }, inr(printed))),
      h("div", {}, h("dt", {}, "Actual total"), h("dd", {}, inr(TRUE_TOTAL)))),
    h("p", { class: "fc-diff", "data-at": "5" },
      diff < 0 ? `${inr(-diff)} short, and the output gives no sign of it.` : `${inr(diff)} too high, and the output gives no sign of it.`));

  const qfl = h("div", { class: "fc-qfl", "data-at": "6" },
    h("p", { class: "fc-qfl-head" }, h("span", { class: "mark", "aria-hidden": "true" }), "What qfl adds to the script's output"),
    ...lines.map((l) => h("p", { class: "fc-qfl-line" },
      h("span", { class: `tag ${l.tag === "Tool" ? "tool" : "script"}` }, l.tag),
      h("span", { html: opaque(l.text) }))));

  const meter = h("div", { class: "fc-meter", "data-at": "5" },
    h("span", { class: "fc-meter-label" }, "Rows the script could use"),
    h("span", { class: "fc-meter-bar" }, h("i", { style: `--v:${usable / DECLARED.length}` })),
    h("span", { class: "fc-meter-num" }, `${usable} of ${DECLARED.length}`));

  const pages = h("div", { class: "pages" }, ...[1, 2, 3].map((p) => pagePanel(f.id, p, byPage.get(p), firstIds, f.ghost)));
  const visual = h("div", { class: "fc-visual" },
    h("div", { class: "fc-visual-head" },
      h("code", {}, 'list_invoices(status: "unpaid")'),
      meter),
    pageTabs(pages),
    pages,
    qfl);

  const card = h("article", { class: "fc", id: `fault-${f.id}`, "aria-labelledby": `fault-${f.id}-h`, "data-stage": "0" }, copy, visual);
  card.querySelector("h3")!.id = `fault-${f.id}-h`;
  return card;
}

function setStage(card: HTMLElement, stage: number): void {
  if (Number(card.dataset.stage) === stage) return;
  card.dataset.stage = String(stage);
  card.querySelectorAll<HTMLElement>("[data-at]").forEach((el) => el.classList.toggle("on", stage >= Number(el.dataset.at)));
  card.classList.toggle("flagged", stage >= 4);
}

export async function initProblem(): Promise<void> {
  const root = $("#faults");
  const track = $("#fault-track");
  const index = $("#fault-index");
  const count = $("#fault-count");
  const prev = $<HTMLButtonElement>("#fault-prev");
  const next = $<HTMLButtonElement>("#fault-next");
  const cards = await Promise.all(FAULTS.map(buildCard));
  cards.forEach((c, i) => {
    setStage(c, 6);
    c.setAttribute("role", "group");
    c.setAttribute("aria-roledescription", "slide");
    c.setAttribute("aria-label", `${i + 1} of ${cards.length}: ${FAULTS[i].name}`);
  });
  track.replaceChildren(...cards);
  const n = cards.length;
  let at = 0;

  const tabs = FAULTS.map((f, i) => {
    const b = h("button", { type: "button", role: "tab", "aria-controls": `fault-${f.id}`, "aria-selected": "false", tabindex: "-1" },
      h("span", { class: "car-n" }, `2.${i + 1}`), f.name);
    b.addEventListener("click", () => go(i));
    return b;
  });
  index.replaceChildren(...tabs);

  function mark(i: number) {
    at = i;
    tabs.forEach((b, j) => { b.setAttribute("aria-selected", String(j === i)); b.tabIndex = j === i ? 0 : -1; });
    cards.forEach((c, j) => c.toggleAttribute("inert", j !== i));
    count.textContent = `${i + 1} of ${n}`;
    prev.disabled = i === 0;
    next.disabled = i === n - 1;
  }
  function go(i: number) {
    i = Math.max(0, Math.min(n - 1, i));
    track.scrollTo({ left: cards[i].offsetLeft, behavior: reducedMotion() ? "auto" : "smooth" });
    mark(i);
  }
  prev.addEventListener("click", () => go(at - 1));
  next.addEventListener("click", () => go(at + 1));
  index.addEventListener("keydown", (e) => {
    const d = e.key === "ArrowRight" ? 1 : e.key === "ArrowLeft" ? -1 : 0;
    if (!d) return;
    e.preventDefault();
    go(at + d);
    tabs[at].focus();
  });
  // A swipe on a phone scrolls the track directly; follow it.
  let raf = 0;
  track.addEventListener("scroll", () => {
    if (raf) return;
    raf = requestAnimationFrame(() => {
      raf = 0;
      const i = Math.round(track.scrollLeft / Math.max(1, track.clientWidth));
      if (i !== at) mark(Math.max(0, Math.min(n - 1, i)));
    });
  }, { passive: true });
  addEventListener("resize", () => track.scrollTo({ left: cards[at].offsetLeft }));
  root.classList.add("ready");
  mark(0);
}
