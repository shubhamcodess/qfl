import { $ } from "./util";

/** The header's light and dark toggle. The choice is kept for the next visit. */
export function initTheme(): void {
  const btn = $("#theme-toggle");
  const root = document.documentElement;
  const sync = () => {
    const dark = root.dataset.theme === "dark";
    btn.setAttribute("aria-label", dark ? "Switch to light theme" : "Switch to dark theme");
    $("meta[name=theme-color]").setAttribute("content", dark ? "#15172a" : "#e9ebf4");
  };
  btn.addEventListener("click", () => {
    root.dataset.theme = root.dataset.theme === "dark" ? "light" : "dark";
    try { localStorage.setItem("qfl.theme", root.dataset.theme); } catch { /* private mode */ }
    sync();
  });
  sync();
}
