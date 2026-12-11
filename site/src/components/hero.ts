/**
 * The hero card replays a short agent run, three times over with a different
 * fault. Tool calls and QFL's line come from running the script against the
 * paper's tools with the real library, in this page. The agent's two replies
 * are written for the story, and the card's caption says so.
 */
import { runScript, type CallRecord } from "../lib/runScript";
import { $, esc, h, inr, onVisible, reducedMotion } from "./util";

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

class Cancelled extends Error {}

/**
 * The card tilts toward the pointer and a soft light follows it. Only for a
 * mouse or trackpad, and never with reduced motion.
 */
function initTilt(stage: HTMLElement): void {
  if (reducedMotion() || !matchMedia("(hover: hover) and (pointer: fine)").matches) return;
  let tx = 0, ty = 0, cx = 0, cy = 0, raf = 0;
  const frame = () => {
    cx += (tx - cx) * 0.1;
    cy += (ty - cy) * 0.1;
    stage.style.setProperty("--rx", `${(-cy * 7).toFixed(2)}deg`);
    stage.style.setProperty("--ry", `${(cx * 9).toFixed(2)}deg`);
    stage.style.setProperty("--mx", `${(50 + cx * 50).toFixed(1)}%`);
    stage.style.setProperty("--my", `${(50 + cy * 50).toFixed(1)}%`);
    raf = Math.abs(tx - cx) + Math.abs(ty - cy) > 0.001 ? requestAnimationFrame(frame) : 0;
  };
  const kick = () => { if (!raf) raf = requestAnimationFrame(frame); };
  stage.addEventListener("pointermove", (e) => {
    const r = stage.getBoundingClientRect();
    tx = Math.max(-1, Math.min(1, ((e.clientX - r.left) / r.width) * 2 - 1));
    ty = Math.max(-1, Math.min(1, ((e.clientY - r.top) / r.height) * 2 - 1));
    stage.classList.add("lit");
    kick();
  });
  stage.addEventListener("pointerleave", () => {
    tx = 0; ty = 0;
    stage.classList.remove("lit");
    kick();
  });
}

export async function initHero(): Promise<void> {
  const stage = $("#stage");
  const card = $("#run");
  const body = $("#run-body");
  const tabsEl = $("#run-tabs");
  const calls = $("#run-calls");
  const qfl = $("#run-qfl");
  const tagEl = $("#run-qfl-tag");
  const lineEl = $("#run-qfl-line");
  const agent = $("#run-agent");
  const first = $("#run-first");
  const second = $("#run-second");
  const deck1 = $("#deck-1");
  const deck2 = $("#deck-2");

  initTilt(stage);
  const prepared = await Promise.all(STORIES.map(prepare));
  const n = prepared.length;

  let onJump = (_i: number) => {};
  const tabs = prepared.map((p, i) => {
    const b = h("button", { type: "button", class: "run-tab", "aria-pressed": "false" },
      h("span", {}, p.story.name), h("span", { class: "trk", "aria-hidden": "true" }, h("i", {})));
    b.addEventListener("click", () => onJump(i));
    return b;
  });
  tabsEl.replaceChildren(...tabs);
  const fills = tabs.map((t) => t.querySelector("i") as HTMLElement);

  function render(p: Prepared, stageN: number) {
    const rows = [...p.calls.map((c) => callRow(c)), ...(stageN >= 4 ? p.extraCalls.map((c) => callRow(c, true)) : [])];
    rows.forEach((el) => el.classList.toggle("in", stageN >= 1));
    calls.replaceChildren(...rows);
    tagEl.textContent = p.tag;
    tagEl.dataset.kind = p.tag === "Tool" ? "tool" : "script";
    lineEl.textContent = p.line;
    first.textContent = `It's ${inr(p.firstTotal)}.`;
    second.textContent = p.story.second(p.fixedTotal);
    agent.classList.toggle("in", stageN >= 2);
    qfl.classList.toggle("in", stageN >= 3);
    agent.classList.toggle("revised", stageN >= 5);
    agent.classList.toggle("fixed", stageN >= 5 && !!p.story.fix);
  }

  function select(i: number) {
    tabs.forEach((t, j) => t.setAttribute("aria-pressed", String(j === i)));
    deck1.textContent = `Next · ${prepared[(i + 1) % n].story.name}`;
    deck2.textContent = prepared[(i + 2) % n].story.name;
  }

  if (reducedMotion()) {
    const show = (i: number) => { select(i); render(prepared[i], 5); fills.forEach((f, j) => (f.style.transform = `scaleX(${j === i ? 1 : 0})`)); };
    onJump = show;
    show(0);
    return;
  }

  // A run can be cut short by a click on another fault: every wait checks a token.
  let token = 0;
  let jump: number | null = null;
  const wakers = new Set<() => void>();
  function jumpTo(i: number) {
    jump = i;
    token++;
    wakers.forEach((w) => w());
  }
  onJump = jumpTo;
  const wait = (ms: number) => new Promise<void>((resolve) => {
    const done = () => { clearTimeout(t); wakers.delete(done); resolve(); };
    const t = setTimeout(done, ms);
    wakers.add(done);
  });

  let visible = true;
  onVisible(card, (v) => (visible = v), 0.1);
  const step = async (ms: number, my: number) => {
    await wait(ms);
    while ((!visible || document.hidden) && my === token) await wait(250);
    if (my !== token) throw new Cancelled();
  };

  async function play(i: number, my: number) {
    const p = prepared[i];
    select(i);
    fills.forEach((f, j) => { f.style.transition = "none"; f.style.transform = `scaleX(${j < i ? 1 : 0})`; });
    body.classList.add("swap");
    stage.classList.remove("deal");
    void stage.offsetWidth;
    stage.classList.add("deal");
    await step(360, my);
    render(p, 0);
    body.classList.remove("swap");
    void fills[i].offsetWidth;
    const total = 500 + p.calls.length * 420 + 300 + 1300 + 1300 + (p.story.fix ? 900 : 0) + HOLD;
    fills[i].style.transition = `transform ${total}ms linear`;
    fills[i].style.transform = "scaleX(1)";

    await step(500, my);
    for (let k = 0; k < p.calls.length; k++) {
      (calls.children[k] as HTMLElement).classList.add("in");
      await step(420, my);
    }
    await step(300, my);
    agent.classList.add("in");
    await step(1300, my);
    qfl.classList.add("in");
    await step(1300, my);
    if (p.story.fix) {
      render(p, 4);
      const fresh = calls.querySelectorAll(".fresh");
      fresh.forEach((el) => el.classList.remove("in"));
      void (calls as HTMLElement).offsetWidth;
      fresh.forEach((el) => el.classList.add("in"));
      await step(900, my);
    }
    render(p, 5);
    await step(HOLD, my);
  }

  const HOLD = 4200;
  let i = 0;
  for (;;) {
    const my = token;
    try {
      await play(i, my);
      i = (i + 1) % n;
    } catch (e) {
      if (!(e instanceof Cancelled)) throw e;
      i = jump ?? (i + 1) % n;
      jump = null;
    }
  }
}
