/**
 * The problem section: six quiet faults, one large card each. On wide screens
 * the section pins and the cards pass by horizontally as the page scrolls;
 * each card builds up its worked example as it arrives. On phones, and with
 * reduced motion, the cards stack and play when they come into view.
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
    (m) => `<span class="opaque" title="A hash of text the tool supplied. QFL never shows the text itself.">${m}</span>`);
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
    h("p", { class: "fc-num" }, `Fault ${String(i + 1).padStart(2, "0")} / ${String(FAULTS.length).padStart(2, "0")}`),
    h("h3", {}, f.name),
    h("p", { class: "fc-def" }, f.def),
    h("dl", { class: "fc-totals", "data-at": "5" },
      h("div", {}, h("dt", {}, "Script printed"), h("dd", { class: "wrong" }, inr(printed))),
      h("div", {}, h("dt", {}, "Actual total"), h("dd", {}, inr(TRUE_TOTAL)))),
    h("p", { class: "fc-diff", "data-at": "5" },
      diff < 0 ? `${inr(-diff)} short, and the output gives no sign of it.` : `${inr(diff)} too high, and the output gives no sign of it.`));

  const qfl = h("div", { class: "fc-qfl", "data-at": "6" },
    h("p", { class: "fc-qfl-head" }, h("span", { class: "mark", "aria-hidden": "true" }), "What QFL adds to the script's output"),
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

const clamp = (v: number, a = 0, b = 1) => Math.min(b, Math.max(a, v));
const ease = (t: number) => (t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2);

export async function initProblem(): Promise<void> {
  const section = $("#problem");
  const track = $("#track");
  const index = $("#problem-index");
  const count = $("#problem-count");
  const bar = $("#problem-bar");
  const cards = await Promise.all(FAULTS.map(buildCard));
  track.replaceChildren(...cards);
  const n = cards.length;

  const buttons = FAULTS.map((f, i) => {
    const b = h("button", { type: "button", "aria-controls": `fault-${f.id}` }, f.name);
    b.addEventListener("click", () => goTo(i));
    return b;
  });
  index.replaceChildren(...buttons);

  const wide = matchMedia("(min-width: 960px) and (min-height: 620px)");
  let pinned = false;
  let segLen = 0;
  let current = 0;
  let target = 0;
  let raf = 0;
  let active = -1;

  function mark(i: number) {
    if (i === active) return;
    active = i;
    buttons.forEach((b, j) => b.setAttribute("aria-current", String(j === i)));
    count.textContent = `${String(i + 1).padStart(2, "0")} / ${String(n).padStart(2, "0")}`;
  }

  function goTo(i: number) {
    if (pinned) {
      const top = section.getBoundingClientRect().top + scrollY;
      scrollTo({ top: top + (i + 0.45) * segLen, behavior: reducedMotion() ? "auto" : "smooth" });
    } else {
      cards[i].scrollIntoView({ behavior: reducedMotion() ? "auto" : "smooth", block: "center" });
    }
  }

  /** Progress through the section in card units: card i sits centred at u = i. */
  function units(): number {
    const r = section.getBoundingClientRect();
    return -r.top / segLen;
  }

  function layout() {
    pinned = wide.matches && !reducedMotion();
    section.classList.toggle("pinned", pinned);
    if (pinned) {
      segLen = Math.round(innerHeight * 0.9);
      section.style.height = `${innerHeight + segLen * (n - 0.4)}px`;
    } else {
      section.style.height = "";
      track.style.transform = "";
      cards.forEach((c) => { c.style.opacity = ""; c.style.transform = ""; });
    }
    tick();
  }

  function frame() {
    raf = 0;
    const u = units();
    const whole = Math.floor(clamp(u, 0, n - 1));
    const frac = clamp(u - whole);
    target = Math.min(n - 1, whole + ease(clamp((frac - 0.5) / 0.5)));
    current += (target - current) * 0.16;
    if (Math.abs(target - current) < 0.001) current = target;
    const step = cards[0].offsetWidth + 40;
    track.style.transform = `translate3d(${(-current * step).toFixed(2)}px,0,0)`;
    cards.forEach((c, i) => {
      const d = Math.min(1, Math.abs(current - i));
      c.style.opacity = String(1 - d * 0.6);
      c.style.transform = `scale(${1 - d * 0.035})`;
      // A card builds its example from just before it arrives until a little after.
      const t = clamp((u - i + 0.5) / 0.6);
      setStage(c, Math.round(t * 6));
    });
    mark(Math.round(current));
    bar.style.transform = `scaleX(${clamp(u / (n - 1))})`;
    if (current !== target) raf = requestAnimationFrame(frame);
  }

  function tick() {
    if (!pinned) return;
    if (!raf) raf = requestAnimationFrame(frame);
  }

  addEventListener("scroll", tick, { passive: true });
  addEventListener("resize", layout);
  wide.addEventListener("change", layout);
  layout();

  // Stacked layout: each card plays its example once it is mostly in view.
  const io = new IntersectionObserver((entries) => {
    for (const e of entries) {
      if (pinned || !e.isIntersecting) continue;
      const card = e.target as HTMLElement;
      const i = cards.indexOf(card);
      mark(i);
      if (card.dataset.played) continue;
      card.dataset.played = "1";
      if (reducedMotion()) { setStage(card, 6); continue; }
      for (let s = 1; s <= 6; s++) setTimeout(() => setStage(card, s), s * 380);
    }
  }, { threshold: 0, rootMargin: "0px 0px -30% 0px" });
  cards.forEach((c) => io.observe(c));
}
