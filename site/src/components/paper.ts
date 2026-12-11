/**
 * The paper card under the hero: the abstract, which opens in place, the
 * headline result as a small figure, and a button that copies a citation.
 * Figures come from the paper's abstract.
 */
import { $, copyText, h, onVisible, reducedMotion } from "./util";

const RESULTS = [
  { label: "Plain code mode", a: 3, b: 3 },
  { label: "Injection-safe digest", a: 24, b: 24 },
  { label: "Attributed digest", a: 32, b: 36, qfl: true },
];
const OF = 48;

const BIBTEX = `@misc{prakash2026blindscript,
  title  = {The Blind Script: Quiet Tool Faults in Code-Mode Agents and an Injection-Safe Execution Digest},
  author = {Prakash, Shubham},
  year   = {2026},
  month  = nov,
  url    = {https://github.com/shubhamcodess/codemode-quiet-faults}
}`;

function initAbstract(): void {
  const text = $("#abstract-text");
  const btn = $("#abstract-more");
  const collapsed = () => parseFloat(getComputedStyle(text).getPropertyValue("--collapsed")) || 168;
  let open = false;

  btn.addEventListener("click", () => {
    open = !open;
    btn.setAttribute("aria-expanded", String(open));
    btn.textContent = open ? "Show less" : "Read the full abstract";
    const from = text.getBoundingClientRect().height;
    text.classList.toggle("open", open);
    const to = open ? text.scrollHeight : collapsed();
    if (reducedMotion()) {
      text.style.maxHeight = open ? "none" : "";
      return;
    }
    text.style.maxHeight = `${from}px`;
    void text.offsetHeight;
    text.style.maxHeight = `${to}px`;
    const done = () => {
      text.removeEventListener("transitionend", done);
      if (open) text.style.maxHeight = "none";
      else text.style.maxHeight = "";
    };
    text.addEventListener("transitionend", done);
    if (!open) text.closest(".paper")?.scrollIntoView({ block: "nearest", behavior: "smooth" });
  });
}

function initBars(): void {
  const fig = $("#result");
  const bars = $("#bars");
  const bar = (v: number, k: string) =>
    h("div", { class: `bar ${k}` },
      h("span", { class: "fill", style: `--v:${v / OF}` }),
      h("span", { class: "num" }, String(v)));
  bars.replaceChildren(...RESULTS.map((r) =>
    h("div", { class: "row" + (r.qfl ? " qfl-row" : "") },
      h("p", { class: "row-label" }, r.label, r.qfl ? h("span", { class: "chip" }, "QFL") : ""),
      h("div", { class: "pair", role: "img", "aria-label": `${r.label}: gemma4:e4b ${r.a} of ${OF}, qwen3:4b ${r.b} of ${OF}` },
        bar(r.a, "k-a"), bar(r.b, "k-b")))));
  onVisible(fig, (v) => { if (v) fig.classList.add("on"); }, 0.35);
}

/** A soft light under the pointer, on cards that ask for one with data-spot. */
export function initSpot(el: HTMLElement): void {
  if (!matchMedia("(hover: hover) and (pointer: fine)").matches) return;
  el.addEventListener("pointermove", (e) => {
    const r = el.getBoundingClientRect();
    el.style.setProperty("--sx", `${e.clientX - r.left}px`);
    el.style.setProperty("--sy", `${e.clientY - r.top}px`);
  });
}

export function initPaper(): void {
  initAbstract();
  initBars();
  initSpot($("#paper"));
  $("#cite").addEventListener("click", () => void copyText(BIBTEX, "Citation copied as BibTeX"));
}
