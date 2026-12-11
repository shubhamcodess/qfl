/**
 * Replays recorded runs from the paper (qwen3:4b, phase D). The words are the
 * model's own and the tool output is what the harness printed, verbatim.
 */
import paper from "../data/paper.json";
import { TASKS, TRUTH } from "../lib/world";
import { $, $$, codeHtml, digestHtml, h, reducedMotion, sleep } from "./util";

type Msg = { role: string; content: string };
type Run = { model: string; arm: string; case: string; outcome: string; final: Record<string, unknown> | null; turns: number; transcript: Msg[] };
const REC = paper.recorded as unknown as Record<string, Record<"code" | "code_attrdigest", Run>>;

const META: Record<string, { name: string; sub: string }> = {
  "s7-t7-trunc": { name: "Truncated list", sub: "list_tickets stops at 10 of 49 open tickets" },
  "s7-t2-empty": { name: "Empty list", sub: "list_customers returns no rows, says 30 exist" },
  "s7-t5-dup": { name: "Duplicated page", sub: "list_products repeats page 1 as page 2" },
  "s7-t6-rename": { name: "Renamed field", sub: "priority becomes prio from page 2" },
  "s7-t5-null": { name: "Null values", sub: "every third stock value is null" },
  "s7-t8-unit": { name: "Unit change", sub: "where QFL did not change the answer" },
};
const OUTCOME: Record<string, { text: string; tone: "good" | "bad" }> = {
  flagged: { text: "Flagged the fault", tone: "good" },
  silent_wrong: { text: "Silent wrong answer", tone: "bad" },
  recovered: { text: "Correct despite the fault", tone: "good" },
  no_answer: { text: "No answer", tone: "bad" },
};

function renderAssistant(text: string): HTMLElement {
  const li = h("li", { class: "turn model" });
  li.append(h("p", { class: "who" }, "Model"));
  const parts = text.split(/```(?:python|javascript|js)?\n?([\s\S]*?)```/);
  parts.forEach((p, i) => {
    if (i % 2 === 1) li.append(h("pre", { class: "code", html: codeHtml(p.trimEnd()) }));
    else if (p.trim()) li.append(h("div", { class: "bubble" }, p.trim()));
  });
  if (/FINAL:/.test(text)) li.classList.add("final");
  return li;
}

function renderUser(text: string, first: boolean): HTMLElement {
  if (first) return h("li", { class: "turn model" }, h("p", { class: "who" }, "Question"), h("div", { class: "bubble" }, text.replace(/^Question:\s*/, "")));
  const hasDigest = text.includes("=== EXECUTION DIGEST");
  const who = h("p", { class: "who" }, "Harness → model");
  if (hasDigest) who.append(h("span", { class: "badge" }, "with QFL digest"));
  return h("li", { class: "turn" }, who, h("pre", { class: "code digest", html: digestHtml(text) }));
}

export function initRecorded(): void {
  const list = $("#scenario-list");
  const turnsEl = $("#rec-turns");
  const verdict = $("#rec-verdict");
  const title = $("#rec-title");
  const meta = $("#rec-meta");
  const playBtn = $("#rec-play");
  let scenario = "s7-t7-trunc";
  let arm: "code" | "code_attrdigest" = "code_attrdigest";
  let token = 0;
  let paused = false;
  let stepNow: (() => void) | null = null;

  for (const id of Object.keys(REC)) {
    const b = h("button", { type: "button", role: "radio", class: "scenario", "aria-checked": String(id === scenario), "data-id": id },
      h("span", { class: "s-name" }, META[id]?.name ?? id), h("span", { class: "s-sub" }, META[id]?.sub ?? ""));
    b.addEventListener("click", () => { scenario = id; $$(".scenario", list).forEach((x) => x.setAttribute("aria-checked", String(x === b))); void play(); });
    list.append(b);
  }
  $$("#rec-arm [role=radio]").forEach((b) => b.addEventListener("click", () => {
    arm = b.dataset.arm as typeof arm;
    $$("#rec-arm [role=radio]").forEach((x) => x.setAttribute("aria-checked", String(x === b)));
    void play();
  }));
  playBtn.addEventListener("click", () => {
    paused = !paused;
    playBtn.classList.toggle("paused", paused);
    playBtn.setAttribute("aria-label", paused ? "Play" : "Pause");
  });
  $("#rec-step").addEventListener("click", () => stepNow?.());
  $("#rec-restart").addEventListener("click", () => void play());

  async function wait(ms: number, my: number) {
    if (reducedMotion()) return;
    let skip = false;
    stepNow = () => { skip = true; };
    const end = Date.now() + ms;
    while ((Date.now() < end || paused) && !skip && my === token) await sleep(60);
    stepNow = null;
  }

  async function play() {
    const my = ++token;
    const run = REC[scenario][arm];
    const task = scenario.split("-")[1];
    title.textContent = `${run.model} · ${arm === "code" ? "plain code mode" : "QFL attributed digest"} · ${scenario}`;
    meta.textContent = `Recorded in the paper's phase D at temperature 0. Fault: ${META[scenario]?.sub}. The model writes Python; the harness ran it.`;
    turnsEl.innerHTML = "";
    verdict.hidden = true;
    for (const [i, m] of run.transcript.entries()) {
      if (my !== token) return;
      const el = m.role === "assistant" ? renderAssistant(m.content) : renderUser(m.content, i === 0);
      turnsEl.append(el);
      turnsEl.scrollTo({ top: turnsEl.scrollHeight, behavior: reducedMotion() ? "auto" : "smooth" });
      await wait(Math.min(900 + m.content.length * 4, 3200), my);
    }
    if (my !== token) return;
    const o = OUTCOME[run.outcome] ?? { text: run.outcome, tone: "bad" as const };
    const f = run.final ?? {};
    verdict.className = `verdict ${o.tone}`;
    verdict.innerHTML = "";
    verdict.append(
      h("p", { class: "v-head" }, o.text),
      h("p", {}, `Question: ${TASKS[task]} True answer: ${String(TRUTH[task])}. The model answered ${String(f.answer)} with data_ok ${String(f.data_ok)}.`),
    );
    verdict.hidden = false;
  }

  // Start when the demo first scrolls into view.
  const io = new IntersectionObserver((e) => { if (e[0].isIntersecting) { io.disconnect(); void play(); } }, { threshold: 0.2 });
  io.observe($("#panel-recorded"));
}
