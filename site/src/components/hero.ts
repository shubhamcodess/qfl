/**
 * The hero card: an agent script types itself out, runs against the paper's
 * tools in this page, and QFL's digest appears line by line. Loops through
 * three short stories. Everything shown is computed, not pasted.
 */
import { runScript } from "../lib/runScript";
import { $, codeHtml, digestLine, onVisible, reducedMotion, sleep } from "./util";

const STORIES = [
  {
    title: "skipped page · list_invoices",
    fault: "rename",
    code: `// Sum unpaid invoices. Page 2 is skipped by mistake.
const p1 = tools.list_invoices({ status: "unpaid", page: 1 });
const p3 = tools.list_invoices({ status: "unpaid", page: 3 });
const rows = [...p1.items, ...p3.items];
print("unpaid total:", rows.reduce((s, r) => s + (r.amount ?? 0), 0));`,
  },
  {
    title: "truncated list · list_invoices",
    fault: "trunc",
    code: `// Follow has_more until the tool says there is no more.
let total = 0;
for (let page = 1; ; page++) {
  const r = tools.list_invoices({ status: "unpaid", page });
  for (const inv of r.items) total += inv.amount;
  if (!r.has_more) break;
}
print("unpaid total:", total);`,
  },
  {
    title: "duplicated page · list_invoices",
    fault: "dup",
    code: `// Count unpaid invoices across all pages.
let count = 0;
for (let page = 1; ; page++) {
  const r = tools.list_invoices({ status: "unpaid", page });
  count += r.items.length;
  if (!r.has_more) break;
}
print("unpaid invoices:", count);`,
  },
];

export function initHero(): void {
  const codeEl = $("#hero-code");
  const printedEl = $("#hero-printed");
  const digestEl = $("#hero-digest");
  const titleEl = $("#hero-title");
  const stepsEl = $("#hero-steps");
  stepsEl.innerHTML = STORIES.map(() => "<i></i>").join("");
  const marks = [...stepsEl.children] as HTMLElement[];

  let visible = true;
  onVisible($("#hero-run"), (v) => (visible = v), 0.05);
  const waitVisible = async () => { while (!visible || document.hidden) await sleep(300); };

  async function show(i: number, animate: boolean) {
    const s = STORIES[i];
    marks.forEach((m, j) => m.classList.toggle("on", j === i));
    titleEl.textContent = `agent script · ${s.title}`;
    const run = await runScript({ code: s.code, faultId: s.fault, qfl: true, format: "attributed", statePersists: false });
    const digest = (run.digest ?? "").split("\n").filter((l) => !/^(Tool-supplied|YOUR SCRIPT lines|Each script)/.test(l));
    if (!animate) {
      codeEl.innerHTML = codeHtml(s.code);
      printedEl.textContent = run.printed;
      digestEl.innerHTML = digest.map(digestLine).join("\n");
      return;
    }
    printedEl.textContent = "";
    digestEl.innerHTML = "";
    codeEl.classList.add("caret");
    for (let n = 0; n <= s.code.length; n += 3) {
      await waitVisible();
      codeEl.innerHTML = codeHtml(s.code.slice(0, n));
      await sleep(14);
    }
    codeEl.innerHTML = codeHtml(s.code);
    codeEl.classList.remove("caret");
    await sleep(450);
    printedEl.textContent = run.printed;
    await sleep(700);
    for (let k = 0; k < digest.length; k++) {
      await waitVisible();
      digestEl.innerHTML = digest.slice(0, k + 1).map(digestLine).join("\n");
      await sleep(digest[k].includes("!") ? 650 : 220);
    }
  }

  if (reducedMotion()) {
    void show(0, false);
    return;
  }
  void (async () => {
    for (let i = 0; ; i = (i + 1) % STORIES.length) {
      await show(i, true);
      await sleep(5200);
      await waitVisible();
    }
  })();
}
