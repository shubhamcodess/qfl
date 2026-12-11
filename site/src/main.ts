import "@fontsource-variable/archivo/wdth.css";
import "@fontsource-variable/source-serif-4/opsz.css";
import "@fontsource-variable/jetbrains-mono/index.css";
import "./styles/site.css";
import paper from "./data/paper.json";
import { LAB } from "./config";
import { initHero } from "./components/hero";
import { initProblem } from "./components/problem";
import { $, h } from "./components/util";

function initTheme(): void {
  const btn = $("#theme-toggle");
  const root = document.documentElement;
  const sync = () => {
    const dark = root.dataset.theme === "dark";
    btn.setAttribute("aria-label", dark ? "Switch to light theme" : "Switch to dark theme");
    $("meta[name=theme-color]").setAttribute("content", dark ? "#0c1018" : "#f1f0eb");
  };
  btn.addEventListener("click", () => {
    root.dataset.theme = root.dataset.theme === "dark" ? "light" : "dark";
    try { localStorage.setItem("qfl.theme", root.dataset.theme); } catch { /* private mode */ }
    sync();
  });
  sync();
}

function initNav(): void {
  const nav = $("#nav");
  const onScroll = () => nav.classList.toggle("scrolled", scrollY > 8);
  addEventListener("scroll", onScroll, { passive: true });
  onScroll();
}

function initLab(): void {
  for (const id of ["#lab-link", "#footer-lab"]) {
    const a = $<HTMLAnchorElement>(id);
    a.textContent = LAB.name;
    a.href = LAB.href;
  }
  $("#footer-projects").replaceChildren(...LAB.projects.map((p) =>
    h("li", {}, h("a", { href: p.href }, p.name), h("span", {}, p.note))));
}

initTheme();
initNav();
initLab();
void initHero();
void initProblem();
$("#build-info").textContent = `Examples use the paper's seeded data from ${paper.source.repo} at ${paper.source.commit.slice(0, 7)}, checked in your browser by QFL's own source.`;
