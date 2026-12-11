/**
 * The fault rail: one card per quiet fault. Each card runs the same careful
 * script (it follows has_more to the end) against list_invoices with that
 * fault, then draws the 62 unpaid invoices the tool declares as cells.
 */
import { runScript, type CallRecord } from "../lib/runScript";
import { FAULT_MENU, TRUTH, WORLD, type Row } from "../lib/world";
import { $, digestLine, esc, h, inr, onVisible, reducedMotion } from "./util";

const IDS = ["trunc", "empty", "dup", "rename", "null", "unit"];
const NAMES: Record<string, string> = {
  trunc: "Truncated list", empty: "Empty success", dup: "Duplicated page",
  rename: "Renamed field", null: "Null values", unit: "Unit change",
};
const SCRIPT = `let total = 0;
for (let page = 1; ; page++) {
  const r = tools.list_invoices({ status: "unpaid", page });
  for (const inv of r.items) total += inv.amount ?? 0;
  if (!r.has_more) break;
}
print(total);`;

type CellState = "got" | "warn" | "miss";

function cellStates(calls: CallRecord[]): CellState[] {
  const declared = WORLD.invoices.filter((x) => x.status === "unpaid");
  const seen = new Map<unknown, { n: number; bad: boolean }>();
  for (const c of calls) {
    for (const it of c.response.items as Row[]) {
      const bad = !("amount" in it) || it.amount === null || it.currency !== "INR";
      const s = seen.get(it.id) ?? { n: 0, bad: false };
      s.n += 1;
      s.bad ||= bad;
      seen.set(it.id, s);
    }
  }
  return declared.map((row) => {
    const s = seen.get(row.id);
    if (!s) return "miss";
    return s.bad || s.n > 1 ? "warn" : "got";
  });
}

export async function initFaults(): Promise<void> {
  const rail = $("#fault-rail");
  const index = $("#rail-index");
  const cards: HTMLElement[] = [];

  for (const [i, id] of IDS.entries()) {
    const f = FAULT_MENU.find((x) => x.id === id)!;
    const run = await runScript({ code: SCRIPT, faultId: id, qfl: true, format: "attributed" });
    const states = cellStates(run.calls);
    const got = states.filter((s) => s !== "miss").length;
    const anomalies = (run.digest ?? "").split("\n").filter((l) => /^list_|^\s+!/.test(l));
    const cells = h("div", { class: "cells", "aria-hidden": "true" });
    for (const s of states) cells.append(h("span", { class: `cell ${s === "miss" ? "" : s}` }));
    const card = h("article", { class: "card fault-card", id: `fault-${id}`, "aria-labelledby": `fault-${id}-h` },
      h("div", { class: "fc-top" },
        h("p", { class: "fc-num" }, h("span", {}, String(i + 1).padStart(2, "0")), h("span", {}, "exit 0 · no error")),
        h("h3", { id: `fault-${id}-h` }, NAMES[id]),
        h("p", { class: "blurb" }, f.blurb)),
      cells,
      h("p", { class: "cells-key" },
        h("span", { html: '<i class="k-got"></i>received' }),
        h("span", { html: '<i class="k-warn"></i>faulty' }),
        h("span", { html: '<i class="k-miss"></i>never arrived' })),
      h("p", { class: "fc-stat" },
        h("span", { html: `received <b>${got}</b> of 62` }),
        h("span", { html: `script total <b>${esc(inr(Number(run.printed)))}</b>` })),
      h("pre", { class: "code digest", html: anomalies.map(digestLine).join("\n"), "aria-label": "QFL digest" }));
    card.setAttribute("aria-description", `The script received ${got} of 62 rows and printed ${run.printed}; the true total is ${TRUTH.t1}.`);
    rail.append(card);
    cards.push(card);
    const b = h("button", { type: "button", "aria-current": i === 0 ? "true" : "false" }, `${String(i + 1).padStart(2, "0")} ${NAMES[id]}`);
    b.addEventListener("click", () => card.scrollIntoView({ behavior: reducedMotion() ? "auto" : "smooth", inline: "start", block: "nearest" }));
    index.append(h("li", {}, b));
  }

  // Which card is in view drives the index.
  const io = new IntersectionObserver((entries) => {
    for (const e of entries) {
      if (e.isIntersecting && e.intersectionRatio > 0.6) {
        const i = cards.indexOf(e.target as HTMLElement);
        [...index.querySelectorAll("button")].forEach((b, j) => b.setAttribute("aria-current", String(j === i)));
      }
    }
  }, { root: rail, threshold: [0.6] });
  cards.forEach((c) => io.observe(c));

  // Drag to scroll with a mouse; touch scrolls natively.
  let down = false, startX = 0, startLeft = 0, moved = false;
  rail.addEventListener("pointerdown", (e) => {
    if (e.pointerType !== "mouse") return;
    down = true; moved = false; startX = e.clientX; startLeft = rail.scrollLeft;
  });
  window.addEventListener("pointermove", (e) => {
    if (!down) return;
    const dx = e.clientX - startX;
    if (Math.abs(dx) > 4) { moved = true; rail.classList.add("dragging"); }
    rail.scrollLeft = startLeft - dx;
  });
  window.addEventListener("pointerup", () => { down = false; rail.classList.remove("dragging"); });
  rail.addEventListener("click", (e) => { if (moved) { e.preventDefault(); e.stopPropagation(); } }, true);
  rail.addEventListener("keydown", (e) => {
    if (e.key !== "ArrowRight" && e.key !== "ArrowLeft") return;
    e.preventDefault();
    const step = cards[0].getBoundingClientRect().width + 16;
    rail.scrollBy({ left: e.key === "ArrowRight" ? step : -step, behavior: reducedMotion() ? "auto" : "smooth" });
  });

  // A slow scan across each card's cells: the guard reading every row.
  if (reducedMotion()) return;
  let visible = false;
  onVisible(rail, (v) => (visible = v), 0.1);
  let tick = 0;
  setInterval(() => {
    if (!visible || document.hidden) return;
    for (const c of cards) {
      const cs = c.querySelectorAll(".cell");
      cs.forEach((el, j) => el.classList.toggle("scan", j === tick % (cs.length + 12)));
    }
    tick++;
  }, 90);
}
