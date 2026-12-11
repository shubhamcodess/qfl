/**
 * The install command, in the hero and in the install section. Until the
 * package is on npm it installs from the GitHub release and shows no npm
 * link; flipping PACKAGE.published in config.ts switches both places over.
 */
import { installCommand, PACKAGE } from "../config";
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

export function initInstall(): void {
  const cmd = installCommand();
  for (const el of $$("[data-install-cmd]")) {
    el.textContent = cmd;
    el.title = cmd;
  }
  for (const b of $$("[data-install-copy]")) b.addEventListener("click", () => void copyText(cmd, "Install command copied"));
  for (const el of $$("[data-install-label]")) el.textContent = PACKAGE.published ? `npm · ${PACKAGE.name}` : `From the v${PACKAGE.version} GitHub release`;
  for (const a of $$<HTMLAnchorElement>("[data-npm-link]")) {
    a.hidden = !PACKAGE.published;
    a.href = PACKAGE.npm;
  }
  for (const el of $$("[data-install-note]")) {
    el.replaceChildren(...(PACKAGE.published
      ? [`${PACKAGE.name} ${PACKAGE.version} on `, h("a", { href: PACKAGE.npm }, "npm"), ". MIT licensed."]
      : [`${PACKAGE.name} isn't on npm yet. This installs v${PACKAGE.version} from the `, h("a", { href: PACKAGE.release }, "GitHub release"), "."]));
  }
  const snippet = document.getElementById("snippet");
  if (snippet) {
    snippet.innerHTML = codeHtml(SNIPPET);
    document.getElementById("snippet-copy")?.addEventListener("click", () => void copyText(SNIPPET, "Code copied"));
  }
}
