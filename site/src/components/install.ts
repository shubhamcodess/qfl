/**
 * The install command, in the hero and in the install section.
 *
 * npm is the default everywhere (`npm install <PACKAGE.name>`). The install section also
 * offers the GitHub release. That option links only to releases/latest and
 * never names a tag or version, so a new release needs no change here. On load
 * the page asks the npm registry for the current version, only to show it.
 */
import { PACKAGE } from "../config";
import { $$, codeHtml, copyText, h } from "./util";

const SNIPPET = `import { DigestGuard, renderDigest } from "${PACKAGE.name}";

// 1. Declare what a response should look like.
const guard = new DigestGuard({
  list_invoices: {
    id: "id",
    filters: ["status"],
    fields: {
      amount: { type: "num" },
      status: { type: "str", enum: ["paid", "unpaid"] },
    },
  },
});

// 2. Give the agent's script the wrapped tools.
const tools = guard.wrap({
  list_invoices: ({ status, page = 1 }) =>
    billing.invoices.list({ status, page }),
});
const scriptOutput = await yourSandbox.run(agentScript, { tools });

// 3. Append the digest to what the model reads.
await guard.settled();
const digest = renderDigest(guard.stats, { format: "attributed" });
return scriptOutput + "\\n" + digest;`;

type Source = "npm" | "github";

const state = {
  /** The version on npm, once the registry has answered. */
  npm: null as string | null,
  /** Which source the install section shows. */
  picked: "npm" as Source,
};

/** Matches the release asset whether npm pack names it qfl-x.y.z.tgz or scope-qfl-x.y.z.tgz. */
const GH_CMD = "npm install ./*qfl-*.tgz";

function command(src: Source): string {
  return src === "npm" ? `npm install ${PACKAGE.name}` : GH_CMD;
}

function setCmd(root: ParentNode, cmd: string): void {
  for (const el of $$("[data-install-cmd]", root)) {
    el.textContent = cmd;
    el.title = cmd;
  }
  for (const b of $$<HTMLButtonElement>("[data-install-copy]", root)) b.onclick = () => void copyText(cmd, "Install command copied");
}

const link = (href: string, text: string) => h("a", { href }, text);

function npmLabel(): string {
  return state.npm ? `${PACKAGE.name} ${state.npm}` : PACKAGE.name;
}

function note(src: Source): (string | Node)[] {
  if (src === "npm") return [`${npmLabel()} on `, link(PACKAGE.npm, "npm"), ". MIT licensed."];
  return [
    "Download the .tgz from the ", link(PACKAGE.latest, "latest GitHub release"),
    ", then run this in the folder you saved it to.",
  ];
}

function render(): void {
  const hero = document.querySelector<HTMLElement>("[data-install-hero]");
  if (hero) {
    setCmd(hero, command("npm"));
    for (const el of $$("[data-install-note]", hero)) {
      el.replaceChildren(`${npmLabel()} on `, link(PACKAGE.npm, "npm"), ", or from the ", link(PACKAGE.latest, "latest GitHub release"), ".");
    }
  }
  for (const el of $$("[data-version]")) el.textContent = state.npm ? `v${state.npm}` : "";
  for (const el of $$("[data-version-sep]")) el.hidden = !state.npm;

  const src = state.picked;
  const box = document.querySelector<HTMLElement>("[data-install-box]");
  if (box) {
    setCmd(box, command(src));
    for (const b of $$<HTMLButtonElement>("[data-src]", box)) b.setAttribute("aria-checked", String(b.dataset.src === src));
    for (const a of $$<HTMLAnchorElement>("[data-src-link]", box)) {
      a.href = src === "npm" ? PACKAGE.npm : PACKAGE.latest;
      a.firstChild!.textContent = src === "npm" ? "npm " : "Releases ";
    }
    for (const el of $$("[data-install-note]", box)) el.replaceChildren(...note(src));
  }
}

/** Ask the public npm registry for the latest published version, if any. */
async function npmVersion(): Promise<string | null> {
  try {
    const res = await fetch(PACKAGE.registry, { headers: { Accept: "application/json" } });
    if (!res.ok) return null;
    const { version } = (await res.json()) as { version?: string };
    return typeof version === "string" && /^\d+\.\d+\.\d+$/.test(version) ? version : null;
  } catch {
    return null;
  }
}

export function initInstall(): void {
  render();
  for (const b of $$<HTMLButtonElement>("[data-install-box] [data-src]")) {
    b.addEventListener("click", () => {
      state.picked = b.dataset.src === "github" ? "github" : "npm";
      render();
    });
  }
  void npmVersion().then((v) => { if (v) { state.npm = v; render(); } });

  const snippet = document.getElementById("snippet");
  if (snippet) {
    snippet.innerHTML = codeHtml(SNIPPET);
    document.getElementById("snippet-copy")?.addEventListener("click", () => void copyText(SNIPPET, "Code copied"));
  }
}
