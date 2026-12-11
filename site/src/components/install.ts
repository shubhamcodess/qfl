/**
 * The install command, in the hero and in the install section. Until the
 * package is on npm it installs from the GitHub release and shows no npm
 * link. On load the page asks the npm registry whether the package is out;
 * once it is, both places switch to `npm install @qfl/core` with the npm link,
 * without a rebuild. PACKAGE.published in config.ts forces the npm form.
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

function render(published: boolean, version: string): void {
  const cmd = published ? `npm install ${PACKAGE.name}` : `npm install ${PACKAGE.tarball}`;
  for (const el of $$("[data-install-cmd]")) {
    el.textContent = cmd;
    el.title = cmd;
  }
  for (const b of $$<HTMLButtonElement>("[data-install-copy]")) b.onclick = () => void copyText(cmd, "Install command copied");
  for (const el of $$("[data-install-label]")) el.textContent = published ? `npm · ${PACKAGE.name}` : `From the v${PACKAGE.version} GitHub release`;
  for (const a of $$<HTMLAnchorElement>("[data-npm-link]")) {
    a.hidden = !published;
    a.href = PACKAGE.npm;
  }
  for (const el of $$("[data-install-note]")) {
    el.replaceChildren(...(published
      ? [`${PACKAGE.name} ${version} on `, h("a", { href: PACKAGE.npm }, "npm"), ". MIT licensed."]
      : [`${PACKAGE.name} isn't on npm yet. This installs v${PACKAGE.version} from the `, h("a", { href: PACKAGE.release }, "GitHub release"), "."]));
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

export function initInstall(): void {
  render(PACKAGE.published, PACKAGE.version);
  if (!PACKAGE.published) void npmVersion().then((v) => { if (v) render(true, v); });
  const snippet = document.getElementById("snippet");
  if (snippet) {
    snippet.innerHTML = codeHtml(SNIPPET);
    document.getElementById("snippet-copy")?.addEventListener("click", () => void copyText(SNIPPET, "Code copied"));
  }
}
