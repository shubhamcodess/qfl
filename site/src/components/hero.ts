/**
 * The hero card replays a short agent run, three times over with a different
 * fault. Tool calls and QFL's line come from running the script against the
 * paper's tools with the real library, in this page. The agent's two replies
 * are written for the story, and the card's caption says so.
 */
import { runScript, type CallRecord } from "../lib/runScript";
import { $, esc, inr, onVisible, reducedMotion, sleep } from "./util";

interface Story {
  fault: string;
  name: string;
  first: string;
  /** A second script the agent runs after reading QFL's line, when it can fix the problem itself. */
  fix?: string;
  second: (total: number) => string;
}

const UNTIL_DONE = (body: string) => `let total = 0;
for (let page = 1; ; page++) {
  const r = tools.list_invoices({ status: "unpaid", page });
  ${body}
  if (!r.has_more) break;
}
print(total);`;

const STORIES: Story[] = [
  {
    fault: "none",
    name: "Skipped page",
    first: `let total = 0;
for (const page of [1, 2]) {
  const r = tools.list_invoices({ status: "unpaid", page });
  for (const inv of r.items) total += inv.amount;
}
print(total);`,
    fix: UNTIL_DONE("for (const inv of r.items) total += inv.amount;"),
    second: (t) => `It's ${inr(t)}. I had missed page 3.`,
  },
  {
    fault: "trunc",
    name: "Truncated list",
    first: UNTIL_DONE("for (const inv of r.items) total += inv.amount;"),
    second: () => "The tool sent only 10 of 62 invoices, so I can't give a reliable total.",
  },
  {
    fault: "rename",
    name: "Renamed field",
    first: UNTIL_DONE("for (const inv of r.items) total += inv.amount ?? 0;"),
    second: () => "37 of the 62 invoices came back without an amount, so this total is incomplete.",
  },
];

interface Prepared {
  story: Story;
  calls: CallRecord[];
  firstTotal: number;
  extraCalls: CallRecord[];
  fixedTotal: number;
  tag: string;
  line: string;
}

/** The first anomaly line of a digest, split into who it blames and its first sentence. */
export function anomaly(digest: string | null): { tag: string; line: string } {
  const raw = (digest ?? "").split("\n").find((l) => l.trimStart().startsWith("!")) ?? "";
  const text = raw.trim().replace(/^!\s*/, "");
  const script = text.startsWith("YOUR SCRIPT");
  const rest = text.replace(/^YOUR SCRIPT\s*/, "").replace(/^TOOL:\s*/, "");
  const first = rest.match(/^.*?\.(?=\s|$)/)?.[0] ?? rest;
  return { tag: script ? "Your script" : "Tool", line: first.charAt(0).toUpperCase() + first.slice(1) };
}

async function prepare(story: Story): Promise<Prepared> {
  const a = await runScript({ code: story.first, faultId: story.fault, qfl: true, format: "attributed" });
  const { tag, line } = anomaly(a.digest);
  let extraCalls: CallRecord[] = [];
  let fixedTotal = Number(a.printed);
  if (story.fix) {
    const b = await runScript({ code: story.fix, faultId: story.fault, qfl: true, format: "attributed" });
    const seen = new Set(a.calls.map((c) => c.args.page));
    extraCalls = b.calls.filter((c) => !seen.has(c.args.page));
    fixedTotal = Number(b.printed);
  }
  return { story, calls: a.calls, firstTotal: Number(a.printed), extraCalls, fixedTotal, tag, line };
}

function callRow(c: CallRecord, fresh = false): HTMLLIElement {
  const li = document.createElement("li");
  li.className = "call" + (fresh ? " fresh" : "");
  const r = c.response;
  const short = !r.has_more && r.page === 1 && r.items.length < r.total_count;
  li.innerHTML =
    `<span class="fn">list_invoices</span>` +
    `<span class="arg">page ${esc(String(c.args.page))}</span>` +
    `<span class="meta${short ? " warn" : ""}">${r.items.length} rows${short ? " · last page" : ""}</span>` +
    `<span class="status">200</span>`;
  return li;
}

export async function initHero(): Promise<void> {
  const card = $("#run");
  const body = $("#run-body");
  const faultEl = $("#run-fault");
  const calls = $("#run-calls");
  const qfl = $("#run-qfl");
  const tagEl = $("#run-qfl-tag");
  const lineEl = $("#run-qfl-line");
  const agent = $("#run-agent");
  const first = $("#run-first");
  const second = $("#run-second");
  const progress = $("#run-progress");

  const prepared = await Promise.all(STORIES.map(prepare));
  progress.innerHTML = prepared.map(() => "<span><i></i></span>").join("");
  const segs = [...progress.querySelectorAll("i")] as HTMLElement[];

  let visible = true;
  onVisible(card, (v) => (visible = v), 0.1);
  const gate = async () => { while (!visible || document.hidden) await sleep(250); };
  const step = async (ms: number) => { await sleep(ms); await gate(); };

  function render(p: Prepared, stage: number) {
    faultEl.textContent = p.story.name;
    const rows = [...p.calls.map((c) => callRow(c)), ...(stage >= 4 ? p.extraCalls.map((c) => callRow(c, true)) : [])];
    rows.forEach((el) => el.classList.toggle("in", stage >= 1));
    calls.replaceChildren(...rows);
    tagEl.textContent = p.tag;
    tagEl.dataset.kind = p.tag === "Tool" ? "tool" : "script";
    lineEl.textContent = p.line;
    first.textContent = `It's ${inr(p.firstTotal)}.`;
    second.textContent = p.story.second(p.fixedTotal);
    agent.classList.toggle("in", stage >= 2);
    qfl.classList.toggle("in", stage >= 3);
    agent.classList.toggle("revised", stage >= 5);
    agent.classList.toggle("fixed", stage >= 5 && !!p.story.fix);
  }

  if (reducedMotion()) {
    render(prepared[0], 5);
    segs[0].style.transform = "scaleX(1)";
    return;
  }

  const HOLD = 4200;
  for (let i = 0; ; i = (i + 1) % prepared.length) {
    const p = prepared[i];
    segs.forEach((s, j) => {
      s.style.transition = "none";
      s.style.transform = `scaleX(${j < i ? 1 : 0})`;
    });
    body.classList.add("swap");
    await step(360);
    render(p, 0);
    body.classList.remove("swap");
    void segs[i].offsetWidth;
    const total = 500 + p.calls.length * 420 + 300 + 1300 + 1300 + (p.story.fix ? 900 : 0) + HOLD;
    segs[i].style.transition = `transform ${total}ms linear`;
    segs[i].style.transform = "scaleX(1)";

    await step(500);
    for (let k = 0; k < p.calls.length; k++) {
      (calls.children[k] as HTMLElement).classList.add("in");
      await step(420);
    }
    await step(300);
    agent.classList.add("in");
    await step(1300);
    qfl.classList.add("in");
    await step(1300);
    if (p.story.fix) {
      render(p, 4);
      const fresh = calls.querySelectorAll(".fresh");
      fresh.forEach((el) => el.classList.remove("in"));
      void (calls as HTMLElement).offsetWidth;
      fresh.forEach((el) => el.classList.add("in"));
      await step(900);
    }
    render(p, 5);
    await step(HOLD);
  }
}
