/**
 * The footer: the lab card, a theme switch that mirrors the header's, and the
 * outlined wordmark, which fills with light where the pointer is.
 */
import { LAB } from "../config";
import { $, h, reducedMotion } from "./util";

function labCard(): void {
  const el = $("#lab-card");
  if (LAB.card) {
    const c = LAB.card;
    el.replaceChildren(
      h("p", { class: "lab-title" }, c.title),
      h("p", { class: "lab-line" }, c.line),
      h("a", { class: "lab-cta", href: c.href }, c.cta, h("span", { "aria-hidden": "true" }, " →")),
    );
    return;
  }
  el.replaceChildren(
    h("p", { class: "lab-kicker" }, "A research product from"),
    h("a", { class: "lab-title", href: LAB.href }, LAB.name, h("span", { "aria-hidden": "true" }, " ↗")),
    h("ul", { class: "lab-projects" }, ...LAB.projects.map((p) =>
      h("li", {}, h("a", { href: p.href }, p.name), h("span", {}, p.note)))),
  );
}

export function themeSwitch(): void {
  const sw = $("#theme-switch");
  const root = document.documentElement;
  const sync = () => {
    const dark = root.dataset.theme === "dark";
    sw.setAttribute("aria-checked", String(dark));
    sw.setAttribute("aria-label", dark ? "Dark theme on" : "Dark theme off");
  };
  sw.addEventListener("click", () => $("#theme-toggle").click());
  new MutationObserver(sync).observe(root, { attributes: true, attributeFilter: ["data-theme"] });
  sync();
}

function wordmark(): void {
  const wm = $("#wordmark");
  if (!matchMedia("(hover: hover) and (pointer: fine)").matches || reducedMotion()) return;
  let raf = 0;
  let x = 0;
  let y = 0;
  wm.addEventListener("pointermove", (e) => {
    const r = wm.getBoundingClientRect();
    x = e.clientX - r.left;
    y = e.clientY - r.top;
    if (!raf) raf = requestAnimationFrame(() => {
      raf = 0;
      wm.style.setProperty("--mx", `${x}px`);
      wm.style.setProperty("--my", `${y}px`);
      wm.style.setProperty("--tilt", `${((x / r.width) - 0.5) * 6}deg`);
    });
  });
  wm.addEventListener("pointerenter", () => wm.classList.add("lit"));
  wm.addEventListener("pointerleave", () => { wm.classList.remove("lit"); wm.style.setProperty("--tilt", "0deg"); });
}

export function initFooter(): void {
  labCard();
  themeSwitch();
  wordmark();
  $("#footer-year").textContent = `© ${new Date().getFullYear()}`;
}
