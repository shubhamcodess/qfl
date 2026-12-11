/**
 * Dialogs that grow out of the thing that opened them. A native <dialog> does
 * the focus trap, Escape and the inert page; this adds the motion: the panel
 * starts at the opener's box and expands to its own, then shrinks back on close.
 */
import { $$, reducedMotion } from "./util";

const EASE = "cubic-bezier(0.2, 0.7, 0.2, 1)";

function fromRect(panel: HTMLElement, origin: Element | null): Keyframe | null {
  if (!origin) return null;
  const a = origin.getBoundingClientRect();
  const b = panel.getBoundingClientRect();
  if (!a.width || !b.width) return null;
  const sx = a.width / b.width;
  const sy = a.height / b.height;
  const dx = a.left + a.width / 2 - (b.left + b.width / 2);
  const dy = a.top + a.height / 2 - (b.top + b.height / 2);
  return { transform: `translate(${dx}px, ${dy}px) scale(${sx}, ${sy})`, opacity: 0.35, borderRadius: "30px" };
}

export function openSheet(dialog: HTMLDialogElement, origin?: Element | null): void {
  if (dialog.open) return;
  const panel = dialog.querySelector<HTMLElement>(".sheet-panel")!;
  dialog.dataset.origin = "";
  (dialog as HTMLDialogElement & { _origin?: Element | null })._origin = origin ?? null;
  document.documentElement.classList.add("locked");
  dialog.showModal();
  if (reducedMotion()) return;
  const start = fromRect(panel, origin ?? null);
  panel.animate(
    start ? [start, { transform: "none", opacity: 1 }] : [{ transform: "translateY(16px) scale(0.98)", opacity: 0 }, { transform: "none", opacity: 1 }],
    { duration: start ? 520 : 320, easing: EASE },
  );
  panel.querySelectorAll<HTMLElement>(".sheet-head, .sheet-body, .sheet-foot").forEach((el, i) =>
    el.animate([{ opacity: 0, transform: "translateY(8px)" }, { opacity: 1, transform: "none" }],
      { duration: 380, delay: 140 + i * 60, easing: EASE, fill: "backwards" }));
}

export function closeSheet(dialog: HTMLDialogElement): void {
  if (!dialog.open || dialog.dataset.closing) return;
  const panel = dialog.querySelector<HTMLElement>(".sheet-panel")!;
  const origin = (dialog as HTMLDialogElement & { _origin?: Element | null })._origin ?? null;
  const done = () => {
    delete dialog.dataset.closing;
    dialog.close();
    document.documentElement.classList.remove("locked");
  };
  if (reducedMotion()) { done(); return; }
  dialog.dataset.closing = "1";
  const end = fromRect(panel, origin);
  panel.animate(
    end ? [{ transform: "none", opacity: 1 }, { ...end, opacity: 0 }] : [{ opacity: 1 }, { transform: "translateY(12px) scale(0.98)", opacity: 0 }],
    { duration: end ? 380 : 220, easing: EASE, fill: "forwards" },
  ).finished.then(done, done);
}

export function initSheets(): void {
  for (const dialog of $$<HTMLDialogElement>("dialog.sheet-d")) {
    dialog.addEventListener("cancel", (e) => { e.preventDefault(); closeSheet(dialog); });
    dialog.addEventListener("click", (e) => {
      // A click on the dialog itself, not its panel, is a click on the backdrop.
      if (e.target === dialog) closeSheet(dialog);
    });
    dialog.querySelectorAll("[data-close]").forEach((b) => b.addEventListener("click", () => closeSheet(dialog)));
    dialog.addEventListener("close", () => document.documentElement.classList.remove("locked"));
  }
}
