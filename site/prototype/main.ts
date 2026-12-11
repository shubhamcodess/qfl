import "@fontsource-variable/archivo/wdth.css";
import "@fontsource-variable/source-serif-4/opsz.css";
import "@fontsource-variable/jetbrains-mono/index.css";
import "./styles/main.css";
import paper from "./data/paper.json";
import { initFaults } from "./components/faults";
import { initHero } from "./components/hero";
import { initLive } from "./components/live";
import { initRecorded } from "./components/recorded";
import { initBenchmarks, initInjection, initLimits, initPlayground, initResults } from "./components/sections";
import { initTabs } from "./components/tabs";
import { $, $$, copyText } from "./components/util";

function initTheme(): void {
  const btn = $("#theme-toggle");
  const root = document.documentElement;
  const sync = () => {
    const dark = root.dataset.theme === "dark";
    btn.setAttribute("aria-label", dark ? "Switch to light theme" : "Switch to dark theme");
    $("meta[name=theme-color]").setAttribute("content", dark ? "#0b1220" : "#f1f0eb");
  };
  btn.addEventListener("click", () => {
    root.dataset.theme = root.dataset.theme === "dark" ? "light" : "dark";
    try { localStorage.setItem("qfl.theme", root.dataset.theme); } catch { /* private mode */ }
    sync();
  });
  sync();
}

function initHeader(): void {
  const header = $(".site-header");
  const onScroll = () => header.classList.toggle("scrolled", scrollY > 8);
  addEventListener("scroll", onScroll, { passive: true });
  onScroll();
  // Highlight the pill of the section in view.
  const links = $$<HTMLAnchorElement>(".pills a[href^='#']");
  const io = new IntersectionObserver((entries) => {
    for (const e of entries) {
      if (!e.isIntersecting) continue;
      links.forEach((a) => a.classList.toggle("active", a.getAttribute("href") === `#${e.target.id}`));
    }
  }, { rootMargin: "-45% 0px -50% 0px" });
  links.forEach((a) => { const s = document.querySelector(a.getAttribute("href")!); if (s) io.observe(s); });
}

function initCopy(): void {
  $$("[data-copy]").forEach((b) => b.addEventListener("click", () => {
    void copyText(document.getElementById(b.dataset.copy!)?.textContent ?? "", "Command copied");
  }));
}

initTheme();
initHeader();
initTabs();
initCopy();
initHero();
initRecorded();
initResults();
initBenchmarks();
initPlayground();
void initFaults();
void initInjection();
void initLimits();
void initLive();
$("#build-info").textContent = `Paper data from ${paper.source.repo} at ${paper.source.commit}. Digests on this page are computed in your browser by QFL's own source.`;
