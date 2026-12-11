export const $ = <T extends HTMLElement = HTMLElement>(sel: string, root: ParentNode = document) => root.querySelector(sel) as T;
export const $$ = <T extends HTMLElement = HTMLElement>(sel: string, root: ParentNode = document) => [...root.querySelectorAll(sel)] as T[];

export const reducedMotion = () => matchMedia("(prefers-reduced-motion: reduce)").matches;
export const sleep = (ms: number) => new Promise<void>((r) => setTimeout(r, ms));

export function esc(s: string): string {
  return s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
}

export function h<K extends keyof HTMLElementTagNameMap>(tag: K, attrs: Record<string, string> = {}, ...kids: (Node | string)[]): HTMLElementTagNameMap[K] {
  const e = document.createElement(tag);
  for (const [k, v] of Object.entries(attrs)) {
    if (k === "class") e.className = v;
    else if (k === "html") e.innerHTML = v;
    else e.setAttribute(k, v);
  }
  e.append(...kids);
  return e;
}

/** Colour one digest line by what it is: a call, a YOUR SCRIPT line, a TOOL line. */
export function digestLine(line: string): string {
  let cls = "";
  if (line.startsWith("===") || line.startsWith("Tool-supplied") || line.startsWith("YOUR SCRIPT lines") ||
      line.startsWith("Each script") || line.startsWith("Variables") || line.startsWith("Running the same")) cls = "d-head";
  else if (/^\S+\(.*\):/.test(line)) cls = "d-call";
  else if (line.includes("! YOUR SCRIPT")) cls = "d-script";
  else if (line.includes("! TOOL") || line.trimStart().startsWith("!")) cls = "d-tool";
  else if (line.startsWith("No anomalies")) cls = "d-ok";
  const body = esc(line).replace(/&lt;opaque #[0-9a-f]+, \d+ chars&gt;/g, (m) => `<span class="d-opaque" title="A hash of text the tool supplied. The text itself is never shown.">${m}</span>`);
  return cls ? `<span class="${cls}">${body}</span>` : body;
}
export function digestHtml(text: string): string {
  return text.split("\n").map(digestLine).join("\n");
}

/** Light syntax colouring for JavaScript and Python snippets. */
export function codeHtml(src: string): string {
  const re = /(\/\/[^\n]*|#[^\n]*)|("(?:[^"\\\n]|\\.)*"|'(?:[^'\\\n]|\\.)*'|`(?:[^`\\]|\\.)*`)|\b(const|let|for|of|if|else|return|await|async|while|break|def|import|from|in|not|and|or|True|False|None|print|function|new)\b|\b(\d[\d_.]*)\b/g;
  let out = "";
  let last = 0;
  for (let m: RegExpExecArray | null; (m = re.exec(src)); ) {
    out += esc(src.slice(last, m.index));
    const [t, com, str, key, num] = m;
    const cls = com ? "c-com" : str ? "c-str" : key ? "c-key" : num ? "c-num" : "";
    out += `<span class="${cls}">${esc(t)}</span>`;
    last = m.index + t.length;
  }
  return out + esc(src.slice(last));
}

export function onVisible(el: Element, cb: (visible: boolean) => void, threshold = 0.25): void {
  new IntersectionObserver((entries) => entries.forEach((e) => cb(e.isIntersecting)), { threshold }).observe(el);
}

let toastEl: HTMLElement | null = null;
export function toast(msg: string): void {
  toastEl ??= document.body.appendChild(h("div", { class: "toast", role: "status" }));
  toastEl.textContent = msg;
  toastEl.classList.add("show");
  setTimeout(() => toastEl?.classList.remove("show"), 1800);
}

export async function copyText(text: string, what = "Copied"): Promise<void> {
  try {
    await navigator.clipboard.writeText(text);
    toast(what);
  } catch {
    toast("Copy failed. Select the text and copy it by hand.");
  }
}

export const inr = (n: number) => "₹" + n.toLocaleString("en-IN");
