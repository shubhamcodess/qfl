/**
 * A dropdown that looks like the rest of the page. The native <select> stays
 * in the DOM as the source of truth (it carries the value, the label and the
 * change event), hidden; a button and a listbox stand in front of it.
 * Keyboard: Enter, Space or the arrows open it; arrows, Home and End move;
 * Enter or Space picks; Escape or Tab closes; typing a letter jumps.
 */
import { $$, h } from "./util";

let openOne: (() => void) | null = null;

export function enhanceSelect(sel: HTMLSelectElement): void {
  if (sel.dataset.enhanced) return;
  sel.dataset.enhanced = "1";
  const id = sel.id || `sel-${Math.random().toString(36).slice(2, 8)}`;
  const label = document.querySelector<HTMLLabelElement>(`label[for="${sel.id}"]`);
  const value = h("span", { class: "dd-value" });
  const btn = h("button", {
    type: "button", class: "dd-btn", id: `${id}-btn`, "aria-haspopup": "listbox", "aria-expanded": "false",
    "aria-controls": `${id}-list`,
  }, value, h("span", { class: "dd-chev", "aria-hidden": "true" }));
  const list = h("ul", { class: "dd-list", id: `${id}-list`, role: "listbox", tabindex: "-1" });
  if (label) {
    label.id ||= `${id}-label`;
    btn.setAttribute("aria-labelledby", `${label.id} ${id}-btn`);
    list.setAttribute("aria-labelledby", label.id);
    label.htmlFor = `${id}-btn`;
  }
  const wrap = h("div", { class: "dd" }, btn, list);
  sel.after(wrap);
  sel.classList.add("dd-native");
  sel.tabIndex = -1;
  sel.setAttribute("aria-hidden", "true");

  let active = 0;
  const opts = () => [...sel.options];

  function render() {
    list.replaceChildren(...opts().map((o, i) => {
      const li = h("li", { role: "option", id: `${id}-opt-${i}`, "aria-selected": String(o.selected), class: "dd-opt" }, o.textContent ?? "");
      li.addEventListener("click", () => pick(i));
      li.addEventListener("pointermove", () => setActive(i, false));
      return li;
    }));
    value.textContent = sel.selectedOptions[0]?.textContent ?? "";
  }
  function setActive(i: number, scroll = true) {
    const items = [...list.children] as HTMLElement[];
    if (!items.length) return;
    active = Math.max(0, Math.min(items.length - 1, i));
    items.forEach((el, j) => el.classList.toggle("active", j === active));
    list.setAttribute("aria-activedescendant", items[active].id);
    if (scroll) items[active].scrollIntoView({ block: "nearest" });
  }
  function open() {
    if (wrap.classList.contains("open")) return;
    openOne?.();
    render();
    wrap.classList.add("open");
    // Open upwards when there is no room below.
    const r = btn.getBoundingClientRect();
    wrap.classList.toggle("up", innerHeight - r.bottom < 260 && r.top > innerHeight - r.bottom);
    btn.setAttribute("aria-expanded", "true");
    setActive(sel.selectedIndex);
    list.focus({ preventScroll: true });
    openOne = close;
  }
  function close(focusBtn = false) {
    if (!wrap.classList.contains("open")) return;
    wrap.classList.remove("open");
    btn.setAttribute("aria-expanded", "false");
    if (openOne === close) openOne = null;
    if (focusBtn) btn.focus({ preventScroll: true });
  }
  function pick(i: number) {
    if (sel.selectedIndex !== i) {
      sel.selectedIndex = i;
      sel.dispatchEvent(new Event("change", { bubbles: true }));
    }
    render();
    close(true);
  }

  btn.addEventListener("click", () => (wrap.classList.contains("open") ? close() : open()));
  btn.addEventListener("keydown", (e) => {
    if (["ArrowDown", "ArrowUp", "Enter", " "].includes(e.key)) { e.preventDefault(); open(); }
  });
  let typed = "";
  let typedAt = 0;
  list.addEventListener("keydown", (e) => {
    const n = sel.options.length;
    if (e.key === "ArrowDown") { e.preventDefault(); setActive(active + 1); }
    else if (e.key === "ArrowUp") { e.preventDefault(); setActive(active - 1); }
    else if (e.key === "Home") { e.preventDefault(); setActive(0); }
    else if (e.key === "End") { e.preventDefault(); setActive(n - 1); }
    else if (e.key === "Enter" || e.key === " ") { e.preventDefault(); pick(active); }
    else if (e.key === "Escape") { e.preventDefault(); e.stopPropagation(); close(true); }
    else if (e.key === "Tab") close();
    else if (e.key.length === 1) {
      const now = Date.now();
      typed = now - typedAt > 700 ? e.key.toLowerCase() : typed + e.key.toLowerCase();
      typedAt = now;
      const i = opts().findIndex((o) => (o.textContent ?? "").toLowerCase().startsWith(typed));
      if (i >= 0) setActive(i);
    }
  });
  list.addEventListener("focusout", (e) => { if (!wrap.contains(e.relatedTarget as Node)) close(); });
  sel.addEventListener("change", render);
  // Options may be added after enhancement; keep the button's text in step.
  new MutationObserver(render).observe(sel, { childList: true });
  render();
}

export function initSelects(root: ParentNode = document): void {
  $$<HTMLSelectElement>("select[data-custom]", root as ParentNode).forEach(enhanceSelect);
  document.addEventListener("pointerdown", (e) => {
    if (openOne && !(e.target as Element).closest(".dd.open")) openOne();
  });
}
