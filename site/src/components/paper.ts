/**
 * Section 1, the paper: a preview of the abstract that opens whole in a
 * dialog, the endorsement request, and the citation, which shows in section 9
 * and copies from every "Copy citation" button.
 */
import { ENDORSE } from "../config";
import { openSheet } from "./sheet";
import { $, $$, copyText } from "./util";

const BIBTEX = `@misc{prakash2026blindscript,
  title  = {The Blind Script: Quiet Tool Faults in Code-Mode Agents and an Injection-Safe Execution Digest},
  author = {Prakash, Shubham},
  year   = {2026},
  month  = nov,
  url    = {https://github.com/shubhamcodess/codemode-quiet-faults}
}`;

function initAbstract(): void {
  const full = $("#abstract-full");
  full.replaceChildren(...[...$("#abstract-text").children].map((p) => p.cloneNode(true)));
  const dialog = $<HTMLDialogElement>("#abstract-dialog");
  $("#abstract-more").addEventListener("click", () => openSheet(dialog, $("#abstract")));
}

function initEndorse(): void {
  const dialog = $<HTMLDialogElement>("#endorse-dialog");
  $<HTMLAnchorElement>("#endorse-link").href = ENDORSE.href;
  for (const b of $$("[data-endorse]")) b.addEventListener("click", () => openSheet(dialog, b));
}

export function initPaper(): void {
  initAbstract();
  initEndorse();
  $("#bibtex").textContent = BIBTEX;
  for (const b of $$("[data-cite]")) b.addEventListener("click", () => void copyText(BIBTEX, "Citation copied as BibTeX"));
}
