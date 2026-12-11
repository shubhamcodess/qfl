/** The live demo: a free OpenRouter model, through the visitor's own key. */
import { runAgent, score, type AgentEvent } from "../lib/agent";
import { connect, finishConnect, forgetKey, freeModels, FREE_ROUTER, RUNS_PER_VISIT, runsLeft, saveKey, storedKey, useRun } from "../lib/openrouter";
import { FAULT_MENU, TASKS, TRUTH } from "../lib/world";
import { $, $$, codeHtml, digestHtml, h, toast } from "./util";

export function openLiveTab(): void {
  $("#tab-live").click();
  $("#demo").scrollIntoView();
}

export async function initLive(): Promise<void> {
  const keyBox = $("#key-box");
  const keyOk = $("#key-ok");
  const runBtn = $<HTMLButtonElement>("#live-run");
  const modelInfo = $("#model-info");
  const budget = $("#live-budget");
  const taskSel = $<HTMLSelectElement>("#live-task");
  const faultSel = $<HTMLSelectElement>("#live-fault");
  const turns = $("#live-turns");
  const verdict = $("#live-verdict");
  const status = $("#live-status");
  const title = $("#live-title");
  let qfl = true;
  let models: string[] = [];
  let abort: AbortController | null = null;

  const refreshKey = () => {
    const k = storedKey();
    keyBox.hidden = !!k;
    keyOk.hidden = !k;
    const left = runsLeft();
    runBtn.disabled = !k || left === 0;
    runBtn.textContent = !k ? "Paste a key to run" : left === 0 ? "No runs left in this visit" : "Run the agent";
    budget.textContent = left === 0
      ? "That was the last run for this visit, which keeps your key inside OpenRouter's free limits. Open the page in a new tab to run again."
      : `${left} of ${RUNS_PER_VISIT} runs left in this visit. Each run makes up to six calls, spaced out to stay under OpenRouter's free limit of 20 a minute.`;
  };

  // Questions on invoices, so the fault menu (which targets list_invoices) applies.
  for (const t of ["t1", "t3", "t8", "t2"]) taskSel.append(h("option", { value: t }, TASKS[t]));
  for (const f of FAULT_MENU) if (f.id !== "scale") faultSel.append(h("option", { value: f.id }, f.label));
  faultSel.value = "trunc";
  $$("#live-arm [role=radio]").forEach((b) => b.addEventListener("click", () => {
    qfl = b.dataset.qfl === "1";
    $$("#live-arm [role=radio]").forEach((x) => x.setAttribute("aria-checked", String(x === b)));
  }));

  $("#or-connect").addEventListener("click", () => void connect());
  $("#or-paste").addEventListener("submit", (e) => {
    e.preventDefault();
    const input = $<HTMLInputElement>("#or-key");
    const v = input.value.trim();
    if (!v) return;
    saveKey(v);
    input.value = "";
    refreshKey();
    toast("Key saved for this tab");
  });
  $("#or-forget").addEventListener("click", () => { forgetKey(); refreshKey(); toast("Key forgotten"); });

  const back = await finishConnect();
  if (back === "connected") { toast("OpenRouter connected"); openLiveTab(); }
  if (back === "failed") { toast("OpenRouter did not return a key. Try again or paste one."); openLiveTab(); }
  refreshKey();

  freeModels().then((ms) => {
    models = ms.map((m) => m.id);
    modelInfo.textContent = ms.length
      ? `${ms[0].name}, picked from ${ms.length} free models on OpenRouter. If it is busy, OpenRouter moves to another free model.`
      : "OpenRouter's free router picks a free model for each call.";
  }).catch(() => {
    modelInfo.textContent = "Couldn't load OpenRouter's model list, so OpenRouter's free router will pick a free model.";
  });

  runBtn.addEventListener("click", async () => {
    const key = storedKey();
    if (!key) return;
    if (abort) { abort.abort(); return; }
    if (runsLeft() === 0) return;
    const use = models.length ? models : [FREE_ROUTER];
    const task = taskSel.value;
    const faultId = faultSel.value;
    abort = new AbortController();
    runBtn.textContent = "Stop";
    status.textContent = "running";
    useRun();
    title.textContent = `Free model · ${qfl ? "qfl attributed digest" : "plain code mode"} · ${FAULT_MENU.find((f) => f.id === faultId)?.label}`;
    turns.innerHTML = "";
    verdict.hidden = true;
    turns.append(h("li", { class: "turn model" }, h("p", { class: "who" }, "Question"), h("div", { class: "bubble" }, TASKS[task])));
    const add = (el: HTMLElement) => { turns.append(el); turns.scrollTo({ top: turns.scrollHeight, behavior: "smooth" }); };
    await runAgent({
      key, models: use, question: TASKS[task], faultId, qfl, format: "attributed", signal: abort.signal,
      onEvent: (e: AgentEvent) => {
        if (e.kind === "model") {
          const li = h("li", { class: "turn model" }, h("p", { class: "who" }, e.model.replace(/:free$/, "")));
          e.text.split(/```(?:javascript|js)?\n?([\s\S]*?)```/).forEach((p, i) => {
            if (i % 2) li.append(h("pre", { class: "code", html: codeHtml(p.trimEnd()) }));
            else if (p.trim()) li.append(h("div", { class: "bubble" }, p.trim()));
          });
          add(li);
        } else if (e.kind === "run") {
          const who = h("p", { class: "who" }, "Sandbox → model");
          if (e.result.digest) who.append(h("span", { class: "badge" }, "with qfl digest"));
          add(h("li", { class: "turn" }, who, h("pre", { class: "code digest", html: digestHtml(e.view) })));
        } else if (e.kind === "final") {
          const s = score(e.final, TRUTH[task], faultId !== "none");
          verdict.className = `verdict ${s.tone === "neutral" ? "" : s.tone}`;
          verdict.innerHTML = "";
          verdict.append(
            h("p", { class: "v-head" }, s.outcome),
            h("p", {}, e.final
              ? `The model answered ${String(e.final.answer)} with data_ok ${String(e.final.data_ok)}. The true answer is ${String(TRUTH[task])}.`
              : "The model gave no FINAL line within six turns."),
          );
          verdict.hidden = false;
        } else {
          add(h("li", { class: "turn empty" }, e.message));
        }
      },
    });
    abort = null;
    status.textContent = "idle";
    refreshKey();
  });
}
