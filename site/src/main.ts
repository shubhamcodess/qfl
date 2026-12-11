import "@fontsource-variable/geist/wght.css";
import "@fontsource-variable/geist-mono/wght.css";
import "@fontsource-variable/source-serif-4/opsz.css";
import "@fontsource-variable/source-serif-4/opsz-italic.css";
import "./styles/site.css";
import paper from "./data/paper.json";
import { LAB } from "./config";
import { initFigure1 } from "./components/figure1";
import { initPaper } from "./components/paper";
import { initProblem } from "./components/problem";
import { initHow } from "./components/how";
import { initInjection, initResults, initBenchmarks, initPlayground, initLimits } from "./components/sections";
import { initRecorded } from "./components/recorded";
import { initLive } from "./components/live";
import { initTabs } from "./components/tabs";
import { initSelects } from "./components/select";
import { initSheets } from "./components/sheet";
import { initInstall } from "./components/install";
import { initFooter } from "./components/footer";
import { $, $$, onVisible } from "./components/util";

function initTheme(): void {
  const btn = $("#theme-toggle");
  const root = document.documentElement;
  const sync = () => {
    const dark = root.dataset.theme === "dark";
    btn.setAttribute("aria-label", dark ? "Switch to light theme" : "Switch to dark theme");
    $("meta[name=theme-color]").setAttribute("content", dark ? "#05060c" : "#e9ebf4");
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

  // Small screens: the section list opens under the bar.
  const btn = $("#menu-btn");
  const menu = $("#menu");
  const set = (open: boolean) => {
    menu.hidden = !open;
    btn.setAttribute("aria-expanded", String(open));
    btn.setAttribute("aria-label", open ? "Close the section menu" : "Open the section menu");
  };
  btn.addEventListener("click", () => set(menu.hidden === true));
  menu.addEventListener("click", (e) => { if ((e.target as Element).closest("a")) set(false); });
  window.addEventListener("keydown", (e: KeyboardEvent) => { if (e.key === "Escape" && !menu.hidden) { set(false); btn.focus(); } });
  matchMedia("(min-width: 1000px)").addEventListener("change", () => set(false));

  // The nav marks the section being read.
  const links = $$<HTMLAnchorElement>(".nav-links a[href^='#'], .menu a[href^='#']");
  const io = new IntersectionObserver((entries) => {
    for (const e of entries) {
      if (!e.isIntersecting) continue;
      const id = `#${e.target.id}`;
      links.forEach((a) => a.classList.toggle("on", a.getAttribute("href") === id));
    }
  }, { rootMargin: "-40% 0px -55% 0px" });
  $$("main > section[id]").forEach((s) => io.observe(s));
}

function initLab(): void {
  const a = $<HTMLAnchorElement>("#lab-link");
  a.textContent = LAB.name;
  a.href = LAB.href;
}

/** Run a section's setup the first time it comes near the screen. */
function lazy(sel: string, fn: () => unknown): void {
  let done = false;
  onVisible($(sel), (v) => { if (v && !done) { done = true; void fn(); } }, 0);
}

initTheme();
initNav();
initLab();
initSheets();
initInstall();
initPaper();
initFooter();
void initFigure1();
void initProblem();
void initHow();
initTabs();
initResults();
initBenchmarks();
lazy("#injection", initInjection);
lazy("#limits", initLimits);
initRecorded();
initPlayground();
initSelects();
void initLive();
$("#build-info").textContent = `Examples use the paper's seeded data from ${paper.source.repo} at ${paper.source.commit.slice(0, 7)}, computed in your browser by qfl's own source.`;
