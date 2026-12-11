import { $$ } from "./util";

/** Accessible tabs: click, and arrow keys between tabs. */
export function initTabs(): void {
  for (const list of $$("[role=tablist]")) {
    const tabs = $$<HTMLButtonElement>("[role=tab]", list);
    const select = (t: HTMLButtonElement) => {
      for (const x of tabs) {
        const on = x === t;
        x.setAttribute("aria-selected", String(on));
        x.tabIndex = on ? 0 : -1;
        document.getElementById(x.getAttribute("aria-controls")!)!.hidden = !on;
      }
    };
    tabs.forEach((t, i) => {
      t.addEventListener("click", () => select(t));
      t.addEventListener("keydown", (e) => {
        if (e.key !== "ArrowRight" && e.key !== "ArrowLeft") return;
        const n = tabs[(i + (e.key === "ArrowRight" ? 1 : tabs.length - 1)) % tabs.length];
        select(n);
        n.focus();
      });
    });
  }
}
