<picture>
  <source media="(prefers-color-scheme: dark)" srcset="https://raw.githubusercontent.com/shubhamcodess/qfl/main/assets/header-dark.svg">
  <img src="https://raw.githubusercontent.com/shubhamcodess/qfl/main/assets/header-light.svg" alt="QFL: quiet-fault lint for code-mode agents" width="640">
</picture>

Your agent's script got `200 OK` and printed an answer. QFL tells the agent what the tools quietly got wrong, without letting tool text into its prompt.

<p>
  <a href="https://github.com/shubhamcodess/qfl/actions/workflows/ci.yml"><img src="https://img.shields.io/github/actions/workflow/status/shubhamcodess/qfl/ci.yml?branch=main&style=for-the-badge&label=CI&labelColor=0b1220&color=0d9488&logo=githubactions&logoColor=white" alt="CI status"></a>
  <a href="https://github.com/shubhamcodess/qfl/releases/latest"><img src="https://img.shields.io/github/v/release/shubhamcodess/qfl?style=for-the-badge&label=release&labelColor=0b1220&color=0d9488&logo=github&logoColor=white" alt="Latest GitHub release"></a>
  <a href="https://github.com/shubhamcodess/qfl/blob/main/LICENSE"><img src="https://img.shields.io/badge/license-MIT-0d9488?style=for-the-badge&labelColor=0b1220" alt="MIT license"></a>
  <a href="https://nodejs.org"><img src="https://img.shields.io/badge/node-%E2%89%A520-0d9488?style=for-the-badge&labelColor=0b1220&logo=nodedotjs&logoColor=white" alt="Node.js 20 or newer"></a>
  <a href="https://www.typescriptlang.org"><img src="https://img.shields.io/badge/TypeScript-types%20included-0d9488?style=for-the-badge&labelColor=0b1220&logo=typescript&logoColor=white" alt="TypeScript types included"></a>
</p>

<p>
  <a href="#quick-start"><picture><source media="(prefers-color-scheme: dark)" srcset="https://raw.githubusercontent.com/shubhamcodess/qfl/main/assets/buttons/quick-start-dark.svg"><img src="https://raw.githubusercontent.com/shubhamcodess/qfl/main/assets/buttons/quick-start-light.svg" alt="Quick start" height="40"></picture></a>
  <a href="https://github.com/shubhamcodess/qfl/blob/main/docs/GUIDE.md"><picture><source media="(prefers-color-scheme: dark)" srcset="https://raw.githubusercontent.com/shubhamcodess/qfl/main/assets/buttons/guide-dark.svg"><img src="https://raw.githubusercontent.com/shubhamcodess/qfl/main/assets/buttons/guide-light.svg" alt="Library guide" height="40"></picture></a>
  <a href="https://github.com/shubhamcodess/qfl/blob/main/SPEC.md"><picture><source media="(prefers-color-scheme: dark)" srcset="https://raw.githubusercontent.com/shubhamcodess/qfl/main/assets/buttons/spec-dark.svg"><img src="https://raw.githubusercontent.com/shubhamcodess/qfl/main/assets/buttons/spec-light.svg" alt="Spec" height="40"></picture></a>
  <a href="https://github.com/shubhamcodess/qfl/blob/main/docs/BENCHMARKS.md"><picture><source media="(prefers-color-scheme: dark)" srcset="https://raw.githubusercontent.com/shubhamcodess/qfl/main/assets/buttons/benchmarks-dark.svg"><img src="https://raw.githubusercontent.com/shubhamcodess/qfl/main/assets/buttons/benchmarks-light.svg" alt="Benchmarks" height="40"></picture></a>
  <a href="https://github.com/shubhamcodess/qfl/blob/main/docs/RESEARCH.md"><picture><source media="(prefers-color-scheme: dark)" srcset="https://raw.githubusercontent.com/shubhamcodess/qfl/main/assets/buttons/paper-dark.svg"><img src="https://raw.githubusercontent.com/shubhamcodess/qfl/main/assets/buttons/paper-light.svg" alt="Paper" height="40"></picture></a>
</p>

<p>
  <picture>
    <source media="(prefers-color-scheme: dark)" srcset="https://raw.githubusercontent.com/shubhamcodess/qfl/main/assets/hero-dark.svg">
    <source media="(prefers-color-scheme: light)" srcset="https://raw.githubusercontent.com/shubhamcodess/qfl/main/assets/hero-light.svg">
    <img alt="An agent script reads pages 1 and 3 of a tool and exits successfully. Page 2 was skipped and page 3 renamed a field. QFL observes every response and appends an execution digest that says which problems the script can fix and which come from the tool, with tool text replaced by an opaque hash." src="https://raw.githubusercontent.com/shubhamcodess/qfl/main/assets/hero-light.svg" width="100%">
  </picture>
</p>

## Why QFL

Code-mode agents call tools from a script and see only what the script prints. When a tool fails *quietly* (a skipped page, a truncated list, a repeated page, a renamed field, a `null` where a value belongs) the script still exits 0, and the model reports a confident, wrong answer.

In [the paper behind QFL](https://github.com/shubhamcodess/qfl/blob/main/docs/RESEARCH.md), two small models in plain code mode each flagged **3 of 48** faulty cases. With QFL's attributed digest appended to the script output, they flagged **32 and 36 of 48**.

- **Runs beside your tools.** Wrap the handlers your runtime already exposes. Every response comes back unchanged.
- **Driven by your schema.** You declare the rows, fields and pagination. There are no vendor-specific rules.
- **Injection-safe by construction.** Tool-supplied names and values never reach the digest. They appear as `<opaque #hash, N chars>`.
- **Tells the agent who can fix it.** `YOUR SCRIPT` lines mean "fetch what you skipped". `TOOL` lines mean "the data is inconsistent, say so".
- **Fits real servers.** Sync or async handlers, MCP `structuredContent` and `isError`, one guard per session, cursor paging, and schemas built from an MCP `outputSchema`.
- **Small and pinned.** No runtime dependencies. 34 golden fixtures pin the digest byte for byte, and 10 of them match the paper's Python reference exactly.

## Install

```bash
npm install @shubhamcodess/qfl
```

QFL is published to npm as [`@shubhamcodess/qfl`](https://www.npmjs.com/package/@shubhamcodess/qfl) with a provenance statement that ties each version to the workflow run that built it; check an installed copy with `npm audit signatures`. Every version is also a [GitHub release](https://github.com/shubhamcodess/qfl/releases/latest) with the same tarball, a SHA-256 checksum and a signed build provenance attestation:

```bash
gh release download --repo shubhamcodess/qfl --pattern '*qfl-*.tgz'
gh attestation verify ./*qfl-*.tgz --repo shubhamcodess/qfl
npm install ./*qfl-*.tgz
```

`gh release download` with no tag takes the latest release. Without the GitHub CLI, download the `.tgz` from the [latest release](https://github.com/shubhamcodess/qfl/releases/latest) page and run the last line in the same folder.

> [!IMPORTANT]
> The npm package is `@shubhamcodess/qfl`. The unscoped `qfl` and anything under the `@qfl` scope on npm don't belong to this project, so don't install them. See [SECURITY.md](https://github.com/shubhamcodess/qfl/blob/main/SECURITY.md#getting-qfl-safely).

QFL is an ESM package for Node.js 20 or newer, written in TypeScript with types included.

## Quick start

**1. Declare what a response should look like.**

```ts
import { DigestGuard, renderDigest } from "@shubhamcodess/qfl";

const guard = new DigestGuard({
  list_invoices: {
    id: "invoice_id",
    filters: ["status"],
    filterValues: { status: ["unpaid", "paid"] }, // shown as is in the digest
    fields: {
      invoice_id: { type: "str" },
      customer: { type: "str" },
      amount: { type: "num" },
      status: { type: "str", enum: ["unpaid", "paid"] },
    },
  },
});
```

**2. Give the agent the wrapped tools.**

```ts
const tools = guard.wrap({
  list_invoices: async ({ status, page = 1 }) => billing.invoices.list({ status, page }),
});

// The agent's script calls tools.list_invoices(...) exactly as before.
```

**3. Append the digest to the script's output.**

```ts
await guard.settled();
const digest = renderDigest(guard.stats, { format: "attributed", statePersists: false });
```

For the run in the picture above, the agent sees this after its own output:

```text
=== EXECUTION DIGEST (generated by the runtime, not by your script) ===
Tool-supplied text is never shown here; it appears as <opaque #hash, N chars>.
YOUR SCRIPT lines are problems your script can fix by running again. TOOL lines mean the responses from the tool itself are inconsistent.
Each script starts fresh: variables from earlier scripts are not available.
list_invoices(status='unpaid'): pages fetched [1, 3], 18 distinct rows, tool declared total_count=30
  ! YOUR SCRIPT skipped page(s) [2]. Fetch them.
  ! TOOL: declared field 'amount' absent from 8 rows on page(s) [3]. Print the keys of one such row to see what replaced it.
  ! TOOL: 1 undeclared item field name(s) <opaque #ebe05efe, 10 chars> on page(s) [3].
Running the same calls again will not change the TOOL lines above.
3 anomaly line(s).
```

The field the tool renamed (`amount_due`) appears only as a hash, so a tool can't use a field name, a value or a filter to talk to the model.

## Add QFL to a code-mode runtime

QFL belongs where your runtime hands tool functions to the sandbox and collects the script's output. Use one guard per run:

```ts
import { DigestGuard, renderDigest } from "@shubhamcodess/qfl";

const base = new DigestGuard(schemas);         // build once

async function runAgentScript(code: string) {
  const guard = base.fork();                   // same schemas, empty state
  const tools = guard.wrap(toolHandlers);      // what the script can call

  const { stdout, timedOut } = await sandbox.run(code, { tools });
  if (!timedOut) await guard.settled();        // after a timeout, render what was observed

  const digest = renderDigest(guard.stats, { format: "attributed", statePersists: false });
  return `${stdout}\n${digest}`;
}
```

Running an MCP server instead? `guardMcpTools` does the same for each MCP session:

```ts
import { guardMcpTools } from "@shubhamcodess/qfl/mcp";

const { handlers, digestFor, endSession } = guardMcpTools(myHandlers, schemas);
server.registerTool("list_invoices", config, handlers.list_invoices);

const digest = await digestFor(sessionId, { format: "attributed" });
```

The [library guide](https://github.com/shubhamcodess/qfl/blob/main/docs/GUIDE.md) covers both in full: every option, other response shapes, cursor paging, schemas from JSON Schema, the CLI, and a security checklist.

## What QFL detects

Every check comes from the schema and pagination you declare.

| Signal | Example | Attributed format says |
|---|---|---|
| Skipped pages | The script fetched pages 1 and 3. | YOUR SCRIPT |
| Unfinished paging | The last page said `has_more=true`, or returned a cursor the script never followed. | YOUR SCRIPT |
| Missing rows | Every page was fetched, the tool declared `total_count=30`, and the run saw 18 distinct rows. | TOOL |
| Repeated rows | Page 2 repeats ids already returned for the same query. | TOOL |
| Field drift | A declared field is missing, `null`, the wrong type, or outside its `enum`. | TOOL |
| Unexpected fields | A row or the envelope has a field you didn't declare. Its name is shown as a hash. | TOOL |
| Failed calls | A call threw, rejected, or returned an MCP `isError` result. | counted by page, not attributed |
| Unreadable responses | A response or a row wasn't an object. | fixed guard note |

QFL can't see a value that is wrong but still matches the schema, such as an amount in the wrong currency unit. See the [known limits](https://github.com/shubhamcodess/qfl/blob/main/SPEC.md#6-known-limits).

## Two digest formats

| | Plain (default) | Attributed |
|---|---|---|
| Call | `renderDigest(stats)` | `renderDigest(stats, { format: "attributed" })` |
| Says | what is inconsistent | what is inconsistent, **who can fix it**, and **on which pages** |
| Best for | logs, CI, tool-calling agents | code-mode agents that can run another script |
| Spec | [§3.1](https://github.com/shubhamcodess/qfl/blob/main/SPEC.md#31-plain-digest-default) | [§3.2](https://github.com/shubhamcodess/qfl/blob/main/SPEC.md#32-attributed-digest-format-attributed) |

`statePersists` adds one line telling the agent whether variables survive between scripts. In the paper, `qwen3:4b` hit a `NameError` in 14 runs because nothing told it that they don't.

## Benchmarks

<p align="center">
  <picture>
    <source media="(prefers-color-scheme: dark)" srcset="https://raw.githubusercontent.com/shubhamcodess/qfl/main/assets/paper-results-dark.svg">
    <source media="(prefers-color-scheme: light)" srcset="https://raw.githubusercontent.com/shubhamcodess/qfl/main/assets/paper-results-light.svg">
    <img alt="Faulty cases flagged out of 48. gemma4:e4b and qwen3:4b: plain code mode 3 and 3; validation instruction 14 and 3; injection-safe digest 24 and 24; attributed digest 32 and 36." src="https://raw.githubusercontent.com/shubhamcodess/qfl/main/assets/paper-results-light.svg" width="80%">
  </picture>
</p>

| Suite | What it covers | Result |
|---|---|---|
| [Paper experiments](https://github.com/shubhamcodess/qfl/blob/main/docs/BENCHMARKS.md#1-the-paper-agents-with-and-without-a-digest) | 2,088 agent runs, four local models | Faulty cases flagged: 3 in plain code mode, 24 with the safe digest, 32 and 36 of 48 with the attributed digest |
| [Format conformance](https://github.com/shubhamcodess/qfl/blob/main/docs/BENCHMARKS.md#2-format-conformance) | 22 plain and 13 attributed golden digests | 35/35 byte-exact; 10/10 match the paper's `guard_attr.py` |
| [Paper corpus](https://github.com/shubhamcodess/qfl/blob/main/docs/BENCHMARKS.md#3-paper-corpus) | 24 cases, 296 calls, six fault types | 16/16 faulty flagged and 8/8 clean cleared, in both formats |
| [Real API snapshots](https://github.com/shubhamcodess/qfl/blob/main/docs/BENCHMARKS.md#4-real-api-snapshots) | Open Library and PokeAPI with seeded faults | 10/10 detectable faults flagged; 0 false alarms |
| [MCP-Atlas outputs](https://github.com/shubhamcodess/qfl/blob/main/docs/BENCHMARKS.md#5-mcp-atlas-tool-outputs) | Real MCP tool outputs with seeded faults | 7/7 detectable faults flagged; 0 false alarms |
| [Injection safety](https://github.com/shubhamcodess/qfl/blob/main/docs/BENCHMARKS.md#6-injection-safety) | 200 rounds of hostile strings, plus hostile values | No tool string in any digest; the renderer never throws |
| [Overhead](https://github.com/shubhamcodess/qfl/blob/main/docs/BENCHMARKS.md#7-overhead-and-digest-size) | Observing pages and rendering a digest | About 0.1 ms per 50-row page; under 0.1 ms per digest |

Reproduce them with `npm test`, `npm run eval:real`, `npm run eval:hf` and `npm run bench` in `ts/`. [BENCHMARKS.md](https://github.com/shubhamcodess/qfl/blob/main/docs/BENCHMARKS.md) gives each number with its source and caveats, and [EVALS.md](https://github.com/shubhamcodess/qfl/blob/main/docs/EVALS.md) describes the method.

## Security model

QFL is defense in depth for one channel: the digest itself. A digest holds only names you chose, integers, page numbers and opaque hashes, so it adds no attacker-controlled text to the model's context. Field names from a server's `outputSchema` are shown as hashes too, unless you vouch for them with `trustNames`. Filter values are shown only when they are short identifiers or values you list in `filterValues`. Rendering never throws, even on circular, BigInt or hostile values.

QFL is **not** a sandbox, an authorization layer or a source of truth, and it doesn't stop tool output that your script prints from reaching the model. Read [SECURITY.md](https://github.com/shubhamcodess/qfl/blob/main/SECURITY.md) and the [architecture notes](https://github.com/shubhamcodess/qfl/blob/main/docs/ARCHITECTURE.md#injection-safety-boundary).

## The paper

QFL is the engineering artifact for:

> **The Blind Script: Quiet Tool Faults in Code-Mode Agents and an Injection-Safe Execution Digest**<br>
> Shubham Prakash, 2026 · [PDF](https://github.com/shubhamcodess/codemode-quiet-faults/blob/main/paper/main.pdf) · [code and data](https://github.com/shubhamcodess/codemode-quiet-faults)

[docs/RESEARCH.md](https://github.com/shubhamcodess/qfl/blob/main/docs/RESEARCH.md) maps each idea in the paper to the code here, and says what the evidence does and doesn't show.

## Documentation

| I want to… | Read |
|---|---|
| Run a first check in five minutes | [Getting started](https://github.com/shubhamcodess/qfl/blob/main/docs/GETTING_STARTED.md) |
| Learn the whole API and its options | [Library guide](https://github.com/shubhamcodess/qfl/blob/main/docs/GUIDE.md) |
| Wire QFL into an app, an MCP server or CI | [Integration guide](https://github.com/shubhamcodess/qfl/blob/main/docs/INTEGRATION.md) |
| Understand state, sessions and the safety boundary | [Architecture](https://github.com/shubhamcodess/qfl/blob/main/docs/ARCHITECTURE.md) |
| Know exactly what each digest line means | [Digest specification](https://github.com/shubhamcodess/qfl/blob/main/SPEC.md) |
| See every number and where it comes from | [Benchmarks](https://github.com/shubhamcodess/qfl/blob/main/docs/BENCHMARKS.md) · [Evaluation method](https://github.com/shubhamcodess/qfl/blob/main/docs/EVALS.md) |
| Trace the research | [Research notes](https://github.com/shubhamcodess/qfl/blob/main/docs/RESEARCH.md) |
| Cut a release | [Releasing](https://github.com/shubhamcodess/qfl/blob/main/docs/RELEASING.md) |
| See what changed | [Changelog](https://github.com/shubhamcodess/qfl/blob/main/CHANGELOG.md) |
| Contribute, get help or report a vulnerability | [Contributing](https://github.com/shubhamcodess/qfl/blob/main/CONTRIBUTING.md) · [Support](https://github.com/shubhamcodess/qfl/blob/main/SUPPORT.md) · [Security](https://github.com/shubhamcodess/qfl/blob/main/SECURITY.md) |

## Contributing

Issues and pull requests are welcome. A change to the digest's wording or behavior updates [SPEC.md](https://github.com/shubhamcodess/qfl/blob/main/SPEC.md) and its golden fixtures together. Start with [CONTRIBUTING.md](https://github.com/shubhamcodess/qfl/blob/main/CONTRIBUTING.md):

```bash
git clone https://github.com/shubhamcodess/qfl && cd qfl/ts
npm install
npm test
```

## Citation

If you use QFL or the digest format in research, please cite the paper. GitHub's **Cite this repository** button reads [CITATION.cff](https://github.com/shubhamcodess/qfl/blob/main/CITATION.cff).

## License

[MIT](https://github.com/shubhamcodess/qfl/blob/main/LICENSE) © Shubham Prakash
