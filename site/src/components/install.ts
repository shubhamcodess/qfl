/**
 * The install command, in the hero and in the install section.
 *
 * The install section offers two sources: npm (`npm install @qfl/core`) and
 * the latest GitHub release. The GitHub option never names a fixed tag: on
 * load the page asks GitHub's API for the latest release and uses its .tgz
 * asset, so a new release shows up here without a rebuild. The page also asks
 * the npm registry whether the package is out; until it is, npm is shown as
 * not available yet and the hero uses the GitHub release.
 */
import { PACKAGE } from "../config";
import { $$, codeHtml, copyText, h } from "./util";

const SNIPPET = `import { DigestGuard, renderDigest } from "@qfl/core";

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
  /** The version on npm, or null while unknown or unpublished. */
  npm: PACKAGE.published ? PACKAGE.version : (null as string | null),
  /** The latest GitHub release and its .tgz asset. */
  gh: { version: PACKAGE.version, tgz: PACKAGE.tarball },
  /** Which source the install section shows. null means "pick for me". */
  picked: null as Source | null,
};

const RELEASE_ASSET = /^https:\/\/github\.com\/shubhamcodess\/qfl\/releases\/download\/[^/?#]+\/[^/?#]+\.tgz$/;

function source(): Source {
  return state.picked ?? (state.npm ? "npm" : "github");
}

function command(src: Source): string {
  return src === "npm" ? `npm install ${PACKAGE.name}` : `npm install ${state.gh.tgz}`;
}

function setCmd(root: ParentNode, cmd: string): void {
  for (const el of $$("[data-install-cmd]", root)) {
    el.textContent = cmd;
    el.title = cmd;
  }
  for (const b of $$<HTMLButtonElement>("[data-install-copy]", root)) b.onclick = () => void copyText(cmd, "Install command copied");
}

function note(src: Source): (string | Node)[] {
  const link = (href: string, text: string) => h("a", { href }, text);
  if (src === "npm") {
    return state.npm
      ? [`${PACKAGE.name} ${state.npm} on `, link(PACKAGE.npm, "npm"), ". MIT licensed."]
      : [`${PACKAGE.name} isn't on npm yet. Until it is, install from the `, link(PACKAGE.latest, "latest GitHub release"), "."];
  }
  return [
    `Installs v${state.gh.version}, the `, link(PACKAGE.latest, "latest GitHub release"),
    ". Or ", link(state.gh.tgz, "download the .tgz"), " and run npm install on the file.",
  ];
}

function render(): void {
  const src = source();

  // The hero shows one command: npm once it's out, the GitHub release before.
  const hero = document.querySelector<HTMLElement>("[data-install-hero]");
  if (hero) {
    const heroSrc: Source = state.npm ? "npm" : "github";
    setCmd(hero, command(heroSrc));
    for (const el of $$("[data-install-note]", hero)) {
      el.replaceChildren(...(state.npm
        ? [`${PACKAGE.name} ${state.npm} on `, h("a", { href: PACKAGE.npm }, "npm"), ", or from the ", h("a", { href: "#install" }, "latest GitHub release"), "."]
        : [`Installs the `, h("a", { href: PACKAGE.latest }, "latest GitHub release"), `. ${PACKAGE.name} isn't on npm yet.`]));
    }
  }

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
    const res = await fetch(`https://registry.npmjs.org/${PACKAGE.name}/latest`, { headers: { Accept: "application/json" } });
    if (!res.ok) return null;
    const { version } = (await res.json()) as { version?: string };
    return typeof version === "string" && /^\d+\.\d+\.\d+/.test(version) ? version : null;
  } catch {
    return null;
  }
}

/** Ask GitHub for the latest release and its .tgz asset. */
async function latestRelease(): Promise<{ version: string; tgz: string } | null> {
  try {
    const res = await fetch(PACKAGE.latestApi, { headers: { Accept: "application/vnd.github+json" } });
    if (!res.ok) return null;
    const rel = (await res.json()) as { tag_name?: string; assets?: { name?: string; browser_download_url?: string }[] };
    const asset = (rel.assets ?? []).find((a) => typeof a.name === "string" && a.name.endsWith(".tgz"));
    const url = asset?.browser_download_url;
    if (typeof url !== "string" || !RELEASE_ASSET.test(url) || typeof rel.tag_name !== "string") return null;
    return { version: rel.tag_name.replace(/^v/, ""), tgz: url };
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
  if (!state.npm) void npmVersion().then((v) => { if (v) { state.npm = v; render(); } });
  void latestRelease().then((r) => { if (r) { state.gh = r; render(); } });

  const snippet = document.getElementById("snippet");
  if (snippet) {
    snippet.innerHTML = codeHtml(SNIPPET);
    document.getElementById("snippet-copy")?.addEventListener("click", () => void copyText(SNIPPET, "Code copied"));
  }
}
