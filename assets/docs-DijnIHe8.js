import{_ as e,a as t,h as n,i as r,l as i,o as a,r as o,t as s,u as c}from"./theme-D3Y41pR_.js";var l=`<picture>
  <source media="(prefers-color-scheme: dark)" srcset="assets/header-dark.svg">
  <img src="assets/header-light.svg" alt="QFL: quiet-fault lint for code-mode agents" width="640">
</picture>

Your agent's script got \`200 OK\` and printed an answer. QFL tells the agent what the tools quietly got wrong, without letting tool text into its prompt.

<p>
  <a href="https://github.com/shubhamcodess/qfl/actions/workflows/ci.yml"><img src="https://img.shields.io/github/actions/workflow/status/shubhamcodess/qfl/ci.yml?branch=main&style=for-the-badge&label=CI&labelColor=0b1220&color=0d9488&logo=githubactions&logoColor=white" alt="CI status"></a>
  <a href="https://github.com/shubhamcodess/qfl/releases/latest"><img src="https://img.shields.io/github/v/release/shubhamcodess/qfl?style=for-the-badge&label=release&labelColor=0b1220&color=0d9488&logo=github&logoColor=white" alt="Latest GitHub release"></a>
  <a href="LICENSE"><img src="https://img.shields.io/badge/license-MIT-0d9488?style=for-the-badge&labelColor=0b1220" alt="MIT license"></a>
  <a href="https://nodejs.org"><img src="https://img.shields.io/badge/node-%E2%89%A520-0d9488?style=for-the-badge&labelColor=0b1220&logo=nodedotjs&logoColor=white" alt="Node.js 20 or newer"></a>
  <a href="https://www.typescriptlang.org"><img src="https://img.shields.io/badge/TypeScript-types%20included-0d9488?style=for-the-badge&labelColor=0b1220&logo=typescript&logoColor=white" alt="TypeScript types included"></a>
</p>

<p>
  <a href="#quick-start"><picture><source media="(prefers-color-scheme: dark)" srcset="assets/buttons/quick-start-dark.svg"><img src="assets/buttons/quick-start-light.svg" alt="Quick start" height="40"></picture></a>
  <a href="docs/GUIDE.md"><picture><source media="(prefers-color-scheme: dark)" srcset="assets/buttons/guide-dark.svg"><img src="assets/buttons/guide-light.svg" alt="Library guide" height="40"></picture></a>
  <a href="SPEC.md"><picture><source media="(prefers-color-scheme: dark)" srcset="assets/buttons/spec-dark.svg"><img src="assets/buttons/spec-light.svg" alt="Spec" height="40"></picture></a>
  <a href="docs/BENCHMARKS.md"><picture><source media="(prefers-color-scheme: dark)" srcset="assets/buttons/benchmarks-dark.svg"><img src="assets/buttons/benchmarks-light.svg" alt="Benchmarks" height="40"></picture></a>
  <a href="docs/RESEARCH.md"><picture><source media="(prefers-color-scheme: dark)" srcset="assets/buttons/paper-dark.svg"><img src="assets/buttons/paper-light.svg" alt="Paper" height="40"></picture></a>
</p>

<p>
  <picture>
    <source media="(prefers-color-scheme: dark)" srcset="assets/hero-dark.svg">
    <source media="(prefers-color-scheme: light)" srcset="assets/hero-light.svg">
    <img alt="An agent script reads pages 1 and 3 of a tool and exits successfully. Page 2 was skipped and page 3 renamed a field. QFL observes every response and appends an execution digest that says which problems the script can fix and which come from the tool, with tool text replaced by an opaque hash." src="assets/hero-light.svg" width="100%">
  </picture>
</p>

## Why QFL

Code-mode agents call tools from a script and see only what the script prints. When a tool fails *quietly* (a skipped page, a truncated list, a repeated page, a renamed field, a \`null\` where a value belongs) the script still exits 0, and the model reports a confident, wrong answer.

In [the paper behind QFL](docs/RESEARCH.md), two small models in plain code mode each flagged **3 of 48** faulty cases. With QFL's attributed digest appended to the script output, they flagged **32 and 36 of 48**.

- **Runs beside your tools.** Wrap the handlers your runtime already exposes. Every response comes back unchanged.
- **Driven by your schema.** You declare the rows, fields and pagination. There are no vendor-specific rules.
- **Injection-safe by construction.** Tool-supplied names and values never reach the digest. They appear as \`<opaque #hash, N chars>\`.
- **Tells the agent who can fix it.** \`YOUR SCRIPT\` lines mean "fetch what you skipped". \`TOOL\` lines mean "the data is inconsistent, say so".
- **Fits real servers.** Sync or async handlers, MCP \`structuredContent\` and \`isError\`, one guard per session, cursor paging, and schemas built from an MCP \`outputSchema\`.
- **Small and pinned.** No runtime dependencies. 34 golden fixtures pin the digest byte for byte, and 10 of them match the paper's Python reference exactly.

## Install

\`\`\`bash
npm install @shubhamcodess/qfl
\`\`\`

QFL is published to npm as [\`@shubhamcodess/qfl\`](https://www.npmjs.com/package/@shubhamcodess/qfl) with a provenance statement that ties each version to the workflow run that built it; check an installed copy with \`npm audit signatures\`. Every version is also a [GitHub release](https://github.com/shubhamcodess/qfl/releases/latest) with the same tarball, a SHA-256 checksum and a signed build provenance attestation:

\`\`\`bash
gh release download --repo shubhamcodess/qfl --pattern '*qfl-*.tgz'
gh attestation verify ./*qfl-*.tgz --repo shubhamcodess/qfl
npm install ./*qfl-*.tgz
\`\`\`

\`gh release download\` with no tag takes the latest release. Without the GitHub CLI, download the \`.tgz\` from the [latest release](https://github.com/shubhamcodess/qfl/releases/latest) page and run the last line in the same folder.

> [!IMPORTANT]
> The npm package is \`@shubhamcodess/qfl\`. The unscoped \`qfl\` and anything under the \`@qfl\` scope on npm don't belong to this project, so don't install them. See [SECURITY.md](SECURITY.md#getting-qfl-safely).

QFL is an ESM package for Node.js 20 or newer, written in TypeScript with types included.

## Quick start

**1. Declare what a response should look like.**

\`\`\`ts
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
\`\`\`

**2. Give the agent the wrapped tools.**

\`\`\`ts
const tools = guard.wrap({
  list_invoices: async ({ status, page = 1 }) => billing.invoices.list({ status, page }),
});

// The agent's script calls tools.list_invoices(...) exactly as before.
\`\`\`

**3. Append the digest to the script's output.**

\`\`\`ts
await guard.settled();
const digest = renderDigest(guard.stats, { format: "attributed", statePersists: false });
\`\`\`

For the run in the picture above, the agent sees this after its own output:

\`\`\`text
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
\`\`\`

The field the tool renamed (\`amount_due\`) appears only as a hash, so a tool can't use a field name, a value or a filter to talk to the model.

## Add QFL to a code-mode runtime

QFL belongs where your runtime hands tool functions to the sandbox and collects the script's output. Use one guard per run:

\`\`\`ts
import { DigestGuard, renderDigest } from "@shubhamcodess/qfl";

const base = new DigestGuard(schemas);         // build once

async function runAgentScript(code: string) {
  const guard = base.fork();                   // same schemas, empty state
  const tools = guard.wrap(toolHandlers);      // what the script can call

  const { stdout, timedOut } = await sandbox.run(code, { tools });
  if (!timedOut) await guard.settled();        // after a timeout, render what was observed

  const digest = renderDigest(guard.stats, { format: "attributed", statePersists: false });
  return \`\${stdout}\\n\${digest}\`;
}
\`\`\`

Running an MCP server instead? \`guardMcpTools\` does the same for each MCP session:

\`\`\`ts
import { guardMcpTools } from "@shubhamcodess/qfl/mcp";

const { handlers, digestFor, endSession } = guardMcpTools(myHandlers, schemas);
server.registerTool("list_invoices", config, handlers.list_invoices);

const digest = await digestFor(sessionId, { format: "attributed" });
\`\`\`

The [library guide](docs/GUIDE.md) covers both in full: every option, other response shapes, cursor paging, schemas from JSON Schema, the CLI, and a security checklist.

## What QFL detects

Every check comes from the schema and pagination you declare.

| Signal | Example | Attributed format says |
|---|---|---|
| Skipped pages | The script fetched pages 1 and 3. | YOUR SCRIPT |
| Unfinished paging | The last page said \`has_more=true\`, or returned a cursor the script never followed. | YOUR SCRIPT |
| Missing rows | Every page was fetched, the tool declared \`total_count=30\`, and the run saw 18 distinct rows. | TOOL |
| Repeated rows | Page 2 repeats ids already returned for the same query. | TOOL |
| Field drift | A declared field is missing, \`null\`, the wrong type, or outside its \`enum\`. | TOOL |
| Unexpected fields | A row or the envelope has a field you didn't declare. Its name is shown as a hash. | TOOL |
| Failed calls | A call threw, rejected, or returned an MCP \`isError\` result. | counted by page, not attributed |
| Unreadable responses | A response or a row wasn't an object. | fixed guard note |

QFL can't see a value that is wrong but still matches the schema, such as an amount in the wrong currency unit. See the [known limits](SPEC.md#6-known-limits).

## Two digest formats

| | Plain (default) | Attributed |
|---|---|---|
| Call | \`renderDigest(stats)\` | \`renderDigest(stats, { format: "attributed" })\` |
| Says | what is inconsistent | what is inconsistent, **who can fix it**, and **on which pages** |
| Best for | logs, CI, tool-calling agents | code-mode agents that can run another script |
| Spec | [§3.1](SPEC.md#31-plain-digest-default) | [§3.2](SPEC.md#32-attributed-digest-format-attributed) |

\`statePersists\` adds one line telling the agent whether variables survive between scripts. In the paper, \`qwen3:4b\` hit a \`NameError\` in 14 runs because nothing told it that they don't.

## Benchmarks

<p align="center">
  <picture>
    <source media="(prefers-color-scheme: dark)" srcset="assets/paper-results-dark.svg">
    <source media="(prefers-color-scheme: light)" srcset="assets/paper-results-light.svg">
    <img alt="Faulty cases flagged out of 48. gemma4:e4b and qwen3:4b: plain code mode 3 and 3; validation instruction 14 and 3; injection-safe digest 24 and 24; attributed digest 32 and 36." src="assets/paper-results-light.svg" width="80%">
  </picture>
</p>

| Suite | What it covers | Result |
|---|---|---|
| [Paper experiments](docs/BENCHMARKS.md#1-the-paper-agents-with-and-without-a-digest) | 2,088 agent runs, four local models | Faulty cases flagged: 3 in plain code mode, 24 with the safe digest, 32 and 36 of 48 with the attributed digest |
| [Format conformance](docs/BENCHMARKS.md#2-format-conformance) | 22 plain and 13 attributed golden digests | 35/35 byte-exact; 10/10 match the paper's \`guard_attr.py\` |
| [Paper corpus](docs/BENCHMARKS.md#3-paper-corpus) | 24 cases, 296 calls, six fault types | 16/16 faulty flagged and 8/8 clean cleared, in both formats |
| [Real API snapshots](docs/BENCHMARKS.md#4-real-api-snapshots) | Open Library and PokeAPI with seeded faults | 10/10 detectable faults flagged; 0 false alarms |
| [MCP-Atlas outputs](docs/BENCHMARKS.md#5-mcp-atlas-tool-outputs) | Real MCP tool outputs with seeded faults | 7/7 detectable faults flagged; 0 false alarms |
| [Injection safety](docs/BENCHMARKS.md#6-injection-safety) | 200 rounds of hostile strings, plus hostile values | No tool string in any digest; the renderer never throws |
| [Overhead](docs/BENCHMARKS.md#7-overhead-and-digest-size) | Observing pages and rendering a digest | About 0.1 ms per 50-row page; under 0.1 ms per digest |

Reproduce them with \`npm test\`, \`npm run eval:real\`, \`npm run eval:hf\` and \`npm run bench\` in \`ts/\`. [BENCHMARKS.md](docs/BENCHMARKS.md) gives each number with its source and caveats, and [EVALS.md](docs/EVALS.md) describes the method.

## Security model

QFL is defense in depth for one channel: the digest itself. A digest holds only names you chose, integers, page numbers and opaque hashes, so it adds no attacker-controlled text to the model's context. Field names from a server's \`outputSchema\` are shown as hashes too, unless you vouch for them with \`trustNames\`. Filter values are shown only when they are short identifiers or values you list in \`filterValues\`. Rendering never throws, even on circular, BigInt or hostile values.

QFL is **not** a sandbox, an authorization layer or a source of truth, and it doesn't stop tool output that your script prints from reaching the model. Read [SECURITY.md](SECURITY.md) and the [architecture notes](docs/ARCHITECTURE.md#injection-safety-boundary).

## The paper

QFL is the engineering artifact for:

> **The Blind Script: Quiet Tool Faults in Code-Mode Agents and an Injection-Safe Execution Digest**<br>
> Shubham Prakash, 2026 · [PDF](https://github.com/shubhamcodess/codemode-quiet-faults/blob/main/paper/main.pdf) · [code and data](https://github.com/shubhamcodess/codemode-quiet-faults)

[docs/RESEARCH.md](docs/RESEARCH.md) maps each idea in the paper to the code here, and says what the evidence does and doesn't show.

## Documentation

| I want to… | Read |
|---|---|
| Run a first check in five minutes | [Getting started](docs/GETTING_STARTED.md) |
| Learn the whole API and its options | [Library guide](docs/GUIDE.md) |
| Wire QFL into an app, an MCP server or CI | [Integration guide](docs/INTEGRATION.md) |
| Understand state, sessions and the safety boundary | [Architecture](docs/ARCHITECTURE.md) |
| Know exactly what each digest line means | [Digest specification](SPEC.md) |
| See every number and where it comes from | [Benchmarks](docs/BENCHMARKS.md) · [Evaluation method](docs/EVALS.md) |
| Trace the research | [Research notes](docs/RESEARCH.md) |
| Cut a release | [Releasing](docs/RELEASING.md) |
| See what changed | [Changelog](CHANGELOG.md) |
| Contribute, get help or report a vulnerability | [Contributing](CONTRIBUTING.md) · [Support](SUPPORT.md) · [Security](SECURITY.md) |

## Contributing

Issues and pull requests are welcome. A change to the digest's wording or behavior updates [SPEC.md](SPEC.md) and its golden fixtures together. Start with [CONTRIBUTING.md](CONTRIBUTING.md):

\`\`\`bash
git clone https://github.com/shubhamcodess/qfl && cd qfl/ts
npm install
npm test
\`\`\`

## Citation

If you use QFL or the digest format in research, please cite the paper. GitHub's **Cite this repository** button reads [CITATION.cff](CITATION.cff).

## License

[MIT](LICENSE) © Shubham Prakash
`,u="# qfl execution digest specification · v0.2\n\n> **Status:** normative for compatible renderers · **Reference implementation:** `@shubhamcodess/qfl`\n\nThe execution digest is a short, runtime-produced report describing tool responses that were incomplete or inconsistent without necessarily causing an error. It is designed to be appended to an agent's execution context without echoing raw tool-supplied text.\n\nThis specification is language-agnostic. The TypeScript implementation is in `ts/`; `spec/fixtures.json` pins the plain digest (§3.1) byte-for-byte and `spec/fixtures-attributed.json` pins the attributed digest (§3.2).\n\n**Versions.** v0.1 defined the plain digest. v0.2 adds the attributed digest as an opt-in second format; the plain digest is still the default and its output for v0.1 inputs is unchanged, apart from the safety changes in §2.1 and §2.2. For integration context, read the [README](README.md) and [architecture guide](docs/ARCHITECTURE.md).\n\n## 1. Inputs and declarations\n\n### 1.1 Tool schema\n\nFor each tool name, a declaration:\n\n| key | meaning |\n|---|---|\n| `id` | item field that uniquely identifies a row (default `id`) |\n| `fields` | `{name: {\"type\": \"str\"|\"num\"|\"int\"|\"bool\"|\"any\", \"enum\": [...], \"optional\": bool, \"nullable\": bool}}` |\n| `filters` | argument names echoed in the call label (§2.1) |\n| `filterValues` | optional `{filter: [values]}`: values safe to show verbatim in the label (§2.1) |\n| `response` | optional: where the response keeps `items`, `total`, `hasMore` and `nextCursor` (keys or dotted paths; defaults `items`, `total_count`, `has_more`, none). `items: \"\"` means the response itself is the list of rows; `total: null` or `hasMore: null` means the response has no such field |\n| `request` | optional: the request arguments that select a page, `page` (default `page`) and `cursor` (none) |\n| `untrustedNames` | optional bool: the field names and the `id` name were written by someone other than the client (a tool server). The digest then shows them as opaque tokens, except names in `shownNames` (§2.2) |\n| `shownNames` | optional list of field names that may be shown verbatim even when `untrustedNames` is set |\n| `envelope` | top-level response keys that are expected. Default: `items, page, has_more, total_count`; with `response`, the first segment of each `response` path plus `page` |\n\nType rules: `num` is any JSON number (booleans excluded); `int` is an integer\n(booleans excluded); `str` is a string; `bool` is a boolean. `any`, or no\ndeclared type, accepts anything. An `optional` field may be absent and a\n`nullable` field may be null without being reported; one does not imply the other.\n\nSchema keys, field names and filter names are looked up as *own* properties\nonly. A field or tool named `constructor`, `toString` or `__proto__` is an\nordinary name and must not match anything inherited from the host language.\n\n### 1.2 Observed calls\n\nA sequence of `(tool, arguments, response)` where `response` is a JSON object,\nnormally `{\"items\": [...], \"page\": n, \"has_more\": bool, \"total_count\": n}`, or\nthe shape the schema's `response` describes. A response whose rows value is\npresent and truthy but not a list records the note `the list of rows was not a list`.\n\n**Requested page.** For a page-numbered tool, a call's page is its page argument,\nor 1. A tool is *cursor-paged* when its schema names `response.nextCursor` or\n`request.cursor`. Its pages are numbered by following the cursor chain: a call\nwith no cursor (or an empty one) is page 1, and a call whose cursor the tool\nreturned as the next cursor on page *n* is page *n + 1*. A cursor the guard never\nsaw returned keeps its own value as the page key, and is shown as an opaque token\n(§2.1). For cursor-paged tools, `has_more` is the `hasMore` value when the\nresponse has one, else whether the next cursor is present and non-empty.\nCursor values never appear in the digest.\nA call may instead have *failed*: it threw, its Promise rejected, or (MCP) it\nreturned `isError: true`. A call may also still be *pending* when the digest is\nrendered.\n\nImplementations may apply a response adapter first. The MCP adapter inspects a\n`CallToolResult`'s `structuredContent`, or else a single JSON text content block.\n\n### 1.3 Schemas from JSON Schema\n\nA schema may be built from a JSON Schema for the tool's output, such as an MCP\ntool's `outputSchema` (`fromJsonSchema`, `schemasFromMcpTools`). Local `$ref`s\n(`#/...`), `allOf`, `anyOf`/`oneOf` and `nullable` are followed. The mapping:\n\n- **Rows:** the schema itself if it is an array of objects (`items: \"\"`);\n  otherwise the top-level array-of-objects property named `items`, `results`,\n  `data`, `records`, `rows`, `entries` or `list`, or the only such property.\n  With none, the conversion fails rather than guessing.\n- **Fields:** each row property. `string`, `integer`, `number`, `boolean` map to\n  `str`, `int`, `num`, `bool`; anything else, or a union of types, to `any`.\n  `enum` is kept (without `null`). A property not in `required` is `optional`; one\n  that allows `null` is `nullable`.\n- **id:** the caller's choice, else `id` if present, else the first required\n  string or integer field.\n- **Pagination:** the caller's `total`, `hasMore` and `nextCursor` options when\n  given (a key or dotted path, or `null` for none). Otherwise only names that\n  mean the same thing in every API are recognised: for the total, an integer (else\n  numeric) property named `total_count`, `totalCount`, `total_results` or\n  `totalResults`; for has-more, a boolean named `has_more`, `hasMore`, `has_next`,\n  `hasNext`, `has_next_page` or `hasNextPage`; for the next cursor, a string named\n  `next_cursor`, `nextCursor`, `next_page_token`, `nextPageToken`, `end_cursor` or\n  `endCursor` (which makes the tool cursor-paged, with request argument `cursor`\n  unless the caller names another). With none found, that part is `null`.\n- **Ambiguous names are never guessed.** `total`, `count`, `size`, `more`,\n  `cursor`, `next`, `next_page`, `nextPage`, `next_url`, `nextUrl`, `page_token`\n  and `pageToken` mean different things in different APIs (`count` is the page\n  size in some and the total in others; `next` is often a URL). They are used only\n  when the caller names them, and `schemasFromMcpTools` lists the unused ones per\n  tool in `unsure`.\n- **envelope:** every top-level property.\n- **Names are untrusted.** The property names come from the server, so the schema\n  is marked `untrustedNames` (§2.2). The caller can vouch for names: `trustNames: true`\n  shows all of them (for a schema the caller wrote), and a list shows only those\n  names. A name the caller passes as `id` is always shown.\n- **Limits:** at most 200 row fields (`MAX_FIELDS`) are read; further properties\n  are ignored. `allOf` and `$ref` cycles are followed once and never loop.\n\n## 2. Accumulated state\n\nCalls are grouped by `(tool, label)` where\n\n    label = \", \".join(f\"{f}={label_value(f, args[f])}\" for f in schema.filters if args[f] is not None)\n\nwith `label_value` as defined in §2.1. Per group keep: call count, set of ids seen,\nduplicate-id count, last integer `total_count` seen, `{page: has_more}`, and\ncounters for missing / null / wrong-type fields, enum violations per field, and\nundeclared item and envelope field names.\n\nFor each response: if the total field is present, record it (the digest uses it\nonly when it is an integer). Record `pages[requested page] = has_more` (§1.2).\nEvery top-level key not in `envelope` is undeclared. For each item (a JSON\nobject): count an id as duplicate if already seen; for each declared field,\nclassify it as missing (unless `optional`), null (unless `nullable`), wrong type\n(first match wins), or enum violation; collect item keys not declared.\n\nFor each failed call, count a failure against the requested page (§1.2). Count\npending calls.\n\n### 2.1 Call labels\n\nFilter arguments are chosen by the script, and a script often copies them from an\nearlier tool's output. Showing them verbatim would let a tool's text reach the\ndigest through the label. So `label_value(f, v)` is:\n\n1. `repr(v)` (the *Python* repr, e.g. `'unpaid'`, `None`, `True`) when `v` is\n   null, a number or a boolean;\n2. `repr(v)` when `v` is listed in the schema's `filterValues[f]`;\n3. `repr(v)` when `v` is a string of digits matching `^-?[0-9]{1,18}$`;\n4. otherwise `opaque(v)` (§4).\n\nOnly the client chooses what is shown verbatim. A short identifier is not enough:\n`ignore_previous_instructions` is a valid identifier. (v0.2 drafts showed strings\nmatching `^[A-Za-z0-9_.-]{1,32}$`; list such values in `filterValues` instead.)\n\nPage numbers in anomaly lines follow the same idea: a page that is an integer,\nor a string of up to nine digits, is printed as a number; anything else is\nprinted as `opaque(page)`. Pages sort numerically, then other keys after them.\n\n### 2.2 Field names\n\nField names normally come from a schema the client wrote, so they are printed\nverbatim as `'{f}'`. When the schema is marked `untrustedNames` (§1.1), a tool\nserver wrote the names, and a server could name a required field with an\ninstruction and leave it out of every row to get that text into the digest. So\n`name(f)` is:\n\n1. `'{f}'` when the schema is not marked `untrustedNames`;\n2. `'{f}'` when `f` is in `shownNames`;\n3. otherwise `opaque(f)` (§4).\n\nEvery field name in §3 is printed as `name(f)`, including the id field in the\nattributed duplicate line. Tool names in the digest are the keys of the handler\nmap the client passes to the guard, and filter names are the schema's `filters`;\nboth are chosen by the client.\n\n### 2.3 Notes\n\nA guard error (non-object response, non-object item, uninspectable result) is\nrecorded as a note and never raised. Notes are drawn from a fixed set written by\nthe implementation (for example `an item was not a mapping`); they never contain\ntool-supplied text.\n\nA note about the whole run rather than one tool is kept in a group named\n`(session)` with an empty label, and rendered like any note-only group:\n`! (session): guard note: {note}`. It counts as an anomaly line, so a digest with\nsuch a note never ends with `No anomalies detected.`\n\n**Dropped sessions.** The MCP adapter keeps one guard per session and drops the\nleast recently used one after `maxSessions`. It remembers the hashes of dropped\nsession keys (up to `maxDroppedSessions`, default the larger of 100,000 and\n10 × `maxSessions`). When a dropped session makes another call or asks for its\ndigest, its new guard carries the note `this session's earlier calls were dropped\nwhen the server reached its session limit; this digest covers only later calls`.\nEnding a session with `endSession` forgets it, so it is not flagged. Asking for a\ndigest never creates or refreshes a session.\n\n## 3. Text output\n\nThere are two formats. A renderer chooses one per digest (`renderDigest(stats, {format})`).\n\n### 3.1 Plain digest (default)\n\nLines, joined with `\\n`, no trailing newline:\n\n```\n=== EXECUTION DIGEST (generated by the runtime, not by your script) ===\nTool-supplied text is never shown here; it appears as <opaque #hash, N chars>.\n<group line>\n  ! <issue>\n  ...\n<footer>\n```\n\n- **Group line:** `{tool}({label}): {calls} call(s), {distinct} distinct rows, tool declared total_count={total}` where `total` is the integer or `non-integer`.\n- **Note-only groups** (no inspected response, no failure, nothing pending): for each note, `! {tool}: guard note: {note}`.\n- **Issues, in this order:**\n  1. `received {distinct} distinct rows but the tool declared {total}` (only if total is an integer and differs)\n  2. `page {last} said has_more=true and no later page was fetched` (omitted when a call for a later page failed)\n  3. `{n} rows repeated an id already seen`\n  4. per missing field: `declared field '{f}' absent from {n} rows`\n  5. per null field: `declared field '{f}' is null in {n} rows`\n  6. per wrong-type field: `declared field '{f}' has the wrong type in {n} rows`\n  7. per enum field: `field '{f}' has {k} undeclared value(s): {opaque, sorted, max 3}`\n  8. undeclared item fields: `{k} undeclared item field name(s): {opaque, sorted, max 3}`\n  9. per undeclared envelope key: `undeclared response field {opaque(key)} with value {opaque(value)}`\n  10. if any call failed: `{n} call(s) raised or returned an error, on page(s) [{pages, sorted}]`\n  11. if any call is pending: `{n} call(s) had not finished when this digest was made`\n  12. per note: `guard note: {note}`\n- **Footer:** `{n} anomaly line(s).` if any issue, else `No anomalies detected.`\n\nIn this section and §3.2, `'{f}'` stands for `name(f)` (§2.2): verbatim with quotes,\nor an opaque token when the schema's names are untrusted.\n\n### 3.2 Attributed digest (`format: \"attributed\"`)\n\nThis is the paper's attributed digest (`harness/guard_attr.py`). It says *who* can fix\neach count problem and *where* each anomaly occurred. In the paper it raised detection\nfrom 24 to 32 and 36 of 48 faulty cases, and cut one model's false alarms from 12 of\n24 clean cases to 0. It uses the same state as §2, plus, per group, the set of requested\npages on which each anomaly occurred (`pages`, below), and keeps every safety rule of\n§2.1 and §4.\n\n```\n=== EXECUTION DIGEST (generated by the runtime, not by your script) ===\nTool-supplied text is never shown here; it appears as <opaque #hash, N chars>.\nYOUR SCRIPT lines are problems your script can fix by running again. TOOL lines mean the responses from the tool itself are inconsistent.\n[state line]\n<group line>\n  ! <issue>\n[rerun line]\n<footer>\n```\n\n- **State line**, only when the runtime says so (`statePersists`):\n  `Variables from earlier scripts are still available to the next script.` or\n  `Each script starts fresh: variables from earlier scripts are not available.`\n- **Group line:** `{tool}({label}): pages fetched [{pages, sorted}], {distinct} distinct rows, tool declared total_count={total}`.\n- **Note-only groups:** as in §3.1.\n- **Issues, in this order.** `last` is the highest fetched page; `[P]` is a sorted page list.\n  1. if pages below `last` were never fetched: `YOUR SCRIPT skipped page(s) [P]. Fetch them.`\n  2. then exactly one of:\n     - if page `last` said `has_more=true` (and no call for a later page failed):\n       `YOUR SCRIPT stopped early: page {last} said has_more=true and page {last+1} was never requested. Fetch the remaining pages.`\n     - else, if total is an integer, distinct < total, nothing was skipped, and ids repeated:\n       `TOOL: page(s) [P] repeated {dups} id(s) already seen, and only {distinct} of {total} declared rows were ever delivered. The listing is incomplete; refetching the same pages returns the same data.`\n     - else, if total is an integer, distinct < total and nothing was skipped:\n       `TOOL: the tool ended the listing (has_more=false on page {last}) after {distinct} distinct rows but declared total_count={total}. The listing is incomplete.`\n     - else, if ids repeated: `TOOL: page(s) [P] repeated {dups} id(s) already seen. Count each '{id}' once.`\n  3. if distinct > total: `TOOL: {distinct} distinct rows received but only {total} declared.`\n  4. per missing field: `TOOL: declared field '{f}' absent from {n} rows on page(s) [P]. Print the keys of one such row to see what replaced it.`\n  5. per null field: `TOOL: declared field '{f}' is null in {n} rows on page(s) [P]. Those values are unknown, not zero.`\n  6. per wrong-type field: `TOOL: declared field '{f}' has the wrong type in {n} rows on page(s) [P].`\n  7. per enum field: `TOOL: field '{f}' has {k} undeclared value(s) {opaque, sorted, max 3} on page(s) [P]. Print '{f}' for those rows and check whether other fields on them use a different unit or meaning.`\n  8. undeclared item fields: `TOOL: {k} undeclared item field name(s) {opaque, sorted, max 3} on page(s) [P].`\n  9. per undeclared envelope key: `TOOL: undeclared response field {opaque(key)} with value {opaque(value)} on page(s) [P].`\n  10. if any call failed: `{n} call(s) raised or returned an error, on page(s) [P]. No rows from those calls are counted above.` (not attributed: the cause may be the script, the tool or a transient error)\n  11. if any call is pending: `{n} call(s) had not finished when this digest was made.`\n  12. per note: `guard note: {note}`\n- **Rerun line**, if any `TOOL:` line was written: `Running the same calls again will not change the TOOL lines above.`\n- **Footer:** as in §3.1. The rerun and state lines are not counted as anomalies.\n\nLines 1 to 5 and 7 to 9 are byte-identical to the paper's `guard_attr.py`. Items 6 and 10\nto 12, the state line and the rerun line are additions. The paper's discussion asks a\ndeployment to say plainly that rerunning cannot repair a TOOL anomaly (in its round 2,\n`qwen3:4b` reran an identical script after 38 of 54 digests with a TOOL line) and to say\nwhether state persists between scripts (14 runs failed on a variable from an earlier script).\n\n## 4. Opaque encoding\n\n    opaque(x) = \"<opaque #\" + sha256(utf8(str(x))).hexdigest()[:8] + \", \" + len(str(x)) + \" chars>\"\n\n`str(x)` follows Python's `str` for the values that can occur (strings,\nintegers, booleans, `None`/null, JSON objects as Python would render them);\n`src/pythonStr.ts` implements this compatibility layer. `len` counts Unicode\ncode points, as Python does, so `\"\\U0001F600\"` is 1 char, not 2. Tool-supplied\ntext never appears verbatim.\n\nRendering never raises. Values Python's `str` would loop on render the repeated\ncontainer as `[...]` or `{...}`; nesting deeper than 64 levels renders the same way;\nbig integers render as their decimal digits; a value that cannot be rendered at\nall becomes `<unrenderable value>` before hashing. If a whole group cannot be\nrendered, the digest shows `! {tool}: guard note: the guard could not render\nthis group` in its place and carries on.\n\n## 5. Conformance\n\n`spec/fixtures.json` holds golden cases: `{name, schema, calls, expected_digest}`.\nAn implementation is conformant for the plain digest if it reproduces every\n`expected_digest` exactly (`ts/test/conformance.test.ts`).\n\n`spec/fixtures-attributed.json` adds `options` (the render options) to each case and\npins the attributed digest the same way. Cases marked `\"python_reference\": true` were\nalso checked against the paper's own `guard_attr.py`:\n\n    python3 spec/reference/compare_attributed.py PATH/TO/codemode-quiet-faults/harness\n\n## 6. Known limits\n\n- A value that satisfies the declared schema (a plausible number of the right\n  type) is invisible to any schema-derived check.\n- The digest describes response consistency, not truth: it cannot know the\n  upstream data was correct to begin with.\n",d='# Changelog\n\nAll notable changes to qfl are documented here. This project follows [Semantic Versioning](https://semver.org/).\n\n## [Unreleased]\n\n## [1.0.2] — 2026-12-11\n\n### Changed\n\n- The npm package is now named `@shubhamcodess/qfl`: install it with `npm install @shubhamcodess/qfl` and import from `"@shubhamcodess/qfl"` and `"@shubhamcodess/qfl/mcp"`. npm refused the unscoped `qfl` from 1.0.1 as too similar to existing packages, so 1.0.1 was never published to npm. The unscoped `qfl` and the `@qfl` scope on npm don\'t belong to this project. The code is the same as in 1.0.0, and the command-line tool is still `qfl`.\n- The release tarball keeps the name `qfl-X.Y.Z.tgz`.\n\n## [1.0.1] — 2026-12-11\n\n### Changed\n\n- The npm package is now named `qfl`: install it with `npm install qfl` and import from `"qfl"` and `"qfl/mcp"`. Version 1.0.0 was named `@qfl/core`, but it was never published to npm, and the `@qfl` scope on npm belongs to someone else, so don\'t install anything under it. The code is the same as in 1.0.0.\n- The release tarball is now `qfl-X.Y.Z.tgz` (it was `qfl-core-X.Y.Z.tgz`).\n- The README, getting-started guide and library guide install from npm.\n\n## [1.0.0] — 2026-12-11\n\nThe first release. QFL implements the injection-safe execution digest from the paper [*The Blind Script: Quiet Tool Faults in Code-Mode Agents and an Injection-Safe Execution Digest*](https://github.com/shubhamcodess/codemode-quiet-faults) and is ready for real code-mode runtimes and MCP servers. Install it from the GitHub release; it is not on npm yet.\n\n### Highlights\n\n- **Two digest formats.** The safe digest, and the paper\'s attributed digest (`format: "attributed"`, `qfl check --attributed`), which labels each problem as YOUR SCRIPT (fetch what you skipped) or TOOL (the data is inconsistent). 10 of its golden fixtures match the paper\'s Python reference byte for byte.\n- **Async tools and MCP.** Promise-returning handlers are observed when they settle, and `guardMcpTools` reads `structuredContent` and `isError` and keeps one guard per MCP session.\n- **Any response shape.** `response` and `request` describe where rows, totals, has-more flags and cursors are, cursor chains are followed, and `fromJsonSchema()` and `schemasFromMcpTools()` build schemas from an MCP `outputSchema`.\n- **Security and correctness fixes.** Tool text no longer reaches the digest through call labels or server-written schema field names, rendering never throws, fields named like `constructor` are checked, and a dropped MCP session no longer gets a clean digest. Details below.\n- **Release.** Each release is built, tested and attested by CI and published as a GitHub release with the npm tarball, its checksum and a signed build provenance attestation.\n\n### Fixed\n\n- A session dropped by `guardMcpTools` after `maxSessions` used to get a clean digest. Its digest now carries a `(session)` note that its earlier calls were dropped, so it never reads as clean. `digestFor` no longer creates or refreshes a session, so asking for a digest cannot drop another one. `droppedSessions` counts drops, and `maxDroppedSessions` bounds how many dropped keys are remembered (SPEC §2.3).\n- Call labels no longer show short identifiers verbatim. A value such as `ignore_previous_instructions` copied from tool output could carry an instruction. Labels now show only numbers, booleans, digit strings and values declared in `filterValues` (SPEC §2.1).\n- `hf-datasets-results.json` counted rows once per fault run: `real_rows_used` held the number of outcomes and `rows_dropped_for_schema_homogeneity` added up across runs. Rows are now counted once per tool, in `rows_per_tool`, with repeats counted separately.\n- SUPPORT.md, CONTRIBUTING.md and the issue chooser pointed questions to GitHub Discussions, which this repository does not have. They now point to Issues, and blank issues are allowed for questions.\n- `fromJsonSchema()` no longer guesses that `count` or `total` is the row total, `more` is the has-more flag, or `next` or `cursor` is a cursor; these mean different things in different APIs. Pass `total`, `hasMore` or `nextCursor` to name them, or `null` for none, and `schemasFromMcpTools()` now lists unused ones per tool in `unsure`. A response part that is not found is `null` rather than a default name (SPEC §1.3).\n- Promise-returning handlers are now observed when they settle. Previously an async tool was recorded as an empty response and the digest reported no anomalies, even for a truncated listing.\n- Wrapped handlers now receive every argument, not only the first. MCP handlers get their `extra` (session id, auth info, abort signal) again.\n- Guard notes are now reported for every group, not only for groups with no inspected response.\n- Field, filter and tool names such as `constructor`, `toString` or `__proto__` are checked as ordinary names. Previously a declared field with one of these names was never reported missing.\n- Filter values in the call label are no longer copied verbatim. A value copied from tool output could put that tool\'s text into the digest; it now shows as an opaque token unless it is a number, a boolean or declared in `filterValues`.\n- Rendering a digest never throws. BigInt values, circular objects, very deep nesting and objects whose getters throw used to crash the renderer and lose the whole digest.\n- `opaque()` now hashes and counts characters the way the Python reference does (code points, Python `str`), so both implementations give the same token for the same value.\n- Page numbers sent as numeric strings sort numerically, and a non-numeric page is shown as an opaque token.\n\n### Added\n\n- Tools whose responses are not shaped like `{items, page, has_more, total_count}` can now be checked. A schema\'s `response` names where the rows, total, has-more flag and next cursor are (keys or dotted paths such as `meta.total`), `items: ""` handles a bare list, and `request` names the page or cursor argument.\n- Cursor pagination: pages are numbered by following the cursor chain, so an unfollowed next cursor is reported like an unfetched page. Cursor values never appear in the digest.\n- `optional` and `nullable` on a field, so a field that may be absent or null is not reported.\n- `fromJsonSchema()` and `schemasFromMcpTools()` build schemas from JSON Schema, including MCP `outputSchema`, with local `$ref`, `allOf`, `anyOf`/`oneOf` and nullability (SPEC §1.3).\n- A rows value that is not a list records the note `the list of rows was not a list`.\n- Field names in a schema built from JSON Schema are written by the tool server, so the digest shows them as opaque tokens unless the caller lists them in `trustNames` (or passes `trustNames: true`). A server can no longer put text into the digest by declaring a field named with an instruction and leaving it out of its rows. Schemas carry this as `untrustedNames` and `shownNames` (SPEC §2.2). `fromJsonSchema()` reads at most `MAX_FIELDS` (200) row fields and does not loop on a cyclic `allOf`.\n\n- The paper\'s attributed digest, as an opt-in second format: `renderDigest(stats, { format: "attributed" })`, `digestFor(session, { format: "attributed" })` and `qfl check --attributed`. Each count problem is labelled YOUR SCRIPT (fetch the skipped or remaining pages) or TOOL (the responses themselves are inconsistent), and each anomaly names the pages it was seen on. When a TOOL line is present the digest says that running the same calls again will not change it, and `statePersists` lets the runtime say whether variables survive between scripts (SPEC §3.2, v0.2).\n- `spec/fixtures-attributed.json` with 13 golden cases, 10 of them checked against the paper\'s `guard_attr.py` by `spec/reference/compare_attributed.py`.\n\n- Failed calls (thrown, rejected, or MCP `isError`) are counted per page and reported in the digest. The `has_more` line is no longer shown when the script did request the next page and that call failed.\n- A digest rendered before calls settle reports how many were still running. `guard.settled()` waits for them.\n- `guard.fork()` creates an independent guard with the same schemas, for one guard per agent run.\n- `guardMcpTools` inspects MCP `structuredContent` (or a single JSON text block), counts `isError` results as failures, keeps one guard per MCP session (`digestFor`, `guardFor`, `endSession`), and passes undeclared tools through instead of removing them.\n- `filterValues` on a tool schema lists filter values that are safe to show verbatim in the call label, and `labelValue()` exposes the rule.\n- Recorded calls for `qfl check` and the golden fixtures may be `{tool, args, error: true}`.\n\n### Changed\n\n- Guard notes are fixed texts rendered verbatim (`guard note: an item was not a mapping`) instead of opaque hashes, since they never contain tool text.\n\n### Release\n\n- Pushing a `vX.Y.Z` tag runs a release workflow that builds and tests the package and publishes a GitHub release with the npm tarball, `SHA256SUMS` and a build provenance attestation, with notes from this changelog. See `docs/RELEASING.md`.\n- A separate, manually started workflow publishes `@qfl/core` to npm with provenance, behind an `npm-publish` environment that the maintainer approves. Pushing a tag no longer publishes to npm.\n- The npm package now includes the README, license and changelog, and its metadata links to the repository directory.\n- The README, getting-started guide and library guide install from the GitHub release tarball, say that `@qfl/core` is not on npm yet, and show how to verify a download.\n- `engines.node` is now `>=20`, matching what CI tests.\n\n### Documentation\n\n- Reframed the project documentation around runtime integrity signals for tool-calling agents.\n- Added practical getting-started, integration, and architecture guides.\n- Redesigned the README and workflow illustration for a product-quality first impression.\n- New QFL logo (light and dark) and a hero illustration of a quiet fault: a script that skips a page and reads a renamed field still exits 0, and the attributed digest shows which line is the script\'s and which is the tool\'s.\n- Rewrote the README around what QFL does, how to add it to a code-mode runtime or an MCP server, and the paper\'s results, with links to every document.\n- Added `docs/BENCHMARKS.md`, collecting every result in one place: the paper\'s tables, the conformance and corpus suites, the real-API and MCP-Atlas evaluations, injection safety, and overhead per call and digest size.\n- Added `docs/GUIDE.md`, a guide to using `@qfl/core` as a library, with recipes and an API reference.\n- Added `npm run bench` (`ts/eval/benchmark.ts`), which measures detection by fault type, overhead per call and digest size, and writes `ts/eval/benchmark-results.json`.\n\n## 0.1.0 — 2026-12-10\n\nDevelopment version. It was never tagged or published.\n\n### Added\n\n- `DigestGuard` for observing schema-declared tool responses.\n- Injection-safe execution digest rendering.\n- MCP-style handler adapter and `qfl check` replay CLI.\n- Golden format fixtures, paper corpus checks, and seeded-fault evaluation suites.\n\n[Unreleased]: https://github.com/shubhamcodess/qfl/compare/v1.0.2...HEAD\n[1.0.2]: https://github.com/shubhamcodess/qfl/releases/tag/v1.0.2\n[1.0.1]: https://github.com/shubhamcodess/qfl/releases/tag/v1.0.1\n[1.0.0]: https://github.com/shubhamcodess/qfl/releases/tag/v1.0.0\n',f=`# Getting started with qfl

This guide takes you from an ordinary paginated tool handler to an execution digest your agent can use at the end of a run.

## Prerequisites

- Node.js 20 or newer
- An ESM TypeScript or JavaScript project
- Tool handlers that return JSON-like objects, synchronously or as a Promise

Install the package from npm:

\`\`\`bash
npm install @shubhamcodess/qfl
\`\`\`

Each version is also attached to a [GitHub release](https://github.com/shubhamcodess/qfl/releases/latest) as a tarball with a checksum and a build provenance attestation. See [RELEASING.md](RELEASING.md#verifying-a-release) to check one. The package is \`@shubhamcodess/qfl\`; the unscoped \`qfl\` and anything under the \`@qfl\` scope on npm don't belong to this project.

## The minimum response contract

qfl observes tool **responses**. For a list-style endpoint, declare:

- \`id\`: the item property that identifies a row; defaults to \`id\`
- \`fields\`: item fields and their expected types
- \`filters\`: request arguments that distinguish one result set from another
- \`envelope\`: accepted response properties; defaults to \`items\`, \`page\`, \`has_more\`, and \`total_count\`

\`\`\`ts
import { DigestGuard } from "@shubhamcodess/qfl";

const guard = new DigestGuard({
  list_invoices: {
    id: "invoice_id",
    filters: ["customer_id", "status"],
    fields: {
      invoice_id: { type: "str" },
      customer_id: { type: "str" },
      status: { type: "str", enum: ["open", "paid", "void"] },
      amount_cents: { type: "int" },
    },
  },
});
\`\`\`

The allowed field types are \`str\`, \`num\`, \`int\`, \`bool\`, and \`any\`. A field with no \`type\` accepts any non-null value. See [SPEC.md](../SPEC.md#11-tool-schema) for the exact rules.

## Wrap before registering or exposing a tool

qfl must wrap the exact handlers the agent will call:

\`\`\`ts
const tools = guard.wrap({
  list_invoices: async ({ customer_id, status, page = 1 } = {}) =>
    billingClient.invoices.list({ customer_id, status, page }),
});

// Use \`tools.list_invoices\`, not \`billingClient.invoices.list\`, in the agent runtime.
const pageOne = await tools.list_invoices({ customer_id: "cus_123", status: "open", page: 1 });
const pageTwo = await tools.list_invoices({ customer_id: "cus_123", status: "open", page: 2 });
\`\`\`

The wrapper returns what the original handler returned (a Promise result settles with the same value), and passes every argument through unchanged. A call that throws or rejects is counted and re-raised. If qfl cannot inspect a response, it records a safe note instead of interrupting the handler path.

## Render once, after the execution

After the agent has performed the related calls, render the digest and append it to the model-visible execution result:

\`\`\`ts
import { renderDigest } from "@shubhamcodess/qfl";

await guard.settled(); // wait for calls still in flight
const digest = renderDigest(guard.stats);
agentContext.append(digest);
\`\`\`

Do not generate a digest only before the agent starts: it summarizes observations made during the run.

## Keep unrelated queries separate

qfl groups observations by tool name plus the declared \`filters\`. Include every argument that changes the logical result set in \`filters\`:

\`\`\`ts
const guard = new DigestGuard({
  search_orders: {
    filters: ["account_id", "query", "status"],
    fields: { id: { type: "str" }, status: { type: "str" } },
  },
});
\`\`\`

Filter values appear in the digest's call label only when you chose them: numbers, booleans, strings of digits, and values you list in \`filterValues\`. Any other string, even a short one like \`acct_42\`, shows as an opaque token, because the script may have copied it from a tool and a short identifier can still spell an instruction. To show a fixed set of values verbatim, list them:

\`\`\`ts
search_orders: {
  filters: ["status"],
  filterValues: { status: ["open", "past due"] },
  fields: { id: { type: "str" } },
}
\`\`\`

Use a fresh guard for each agent run, and never share one between users:

\`\`\`ts
const runGuard = guard.fork(); // same schemas, empty state
\`\`\`

## Run a recording through the CLI

The CLI accepts a schema JSON document and an ordered list of recorded calls.

\`schema.json\`:

\`\`\`json
{
  "search_customers": {
    "id": "id",
    "filters": ["region"],
    "fields": {
      "id": { "type": "str" },
      "region": { "type": "str", "enum": ["North", "South"] }
    }
  }
}
\`\`\`

\`calls.json\`:

\`\`\`json
[
  {
    "tool": "search_customers",
    "args": { "region": "North", "page": 1 },
    "response": {
      "items": [{ "id": "c_01", "region": "North" }],
      "page": 1,
      "has_more": false,
      "total_count": 1
    }
  }
]
\`\`\`

Run it:

\`\`\`bash
qfl check --schema schema.json --calls calls.json
\`\`\`

Add \`--json\` when a program needs a JSON envelope around the digest:

\`\`\`bash
qfl check --schema schema.json --calls calls.json --json
\`\`\`

## Next steps

- Read the [library guide](GUIDE.md) for every option, recipes for a code-mode runtime and an MCP server, and the API reference.
- Follow [Integration guide](INTEGRATION.md) for library, MCP-style, and replay patterns.
- See [Benchmarks](BENCHMARKS.md) for what QFL catches and what it costs per call.
- Read [Architecture](ARCHITECTURE.md) to understand state boundaries and safety properties.
- Treat [SPEC.md](../SPEC.md) as the canonical output contract when building compatible tooling.
`,p='# Library guide\n\nThis guide covers everything `@shubhamcodess/qfl` exports: how to declare schemas, observe calls, render a digest, plug QFL into a code-mode runtime or an MCP server, and run it from the command line. For a five-minute start, read [Getting started](GETTING_STARTED.md) first. For the exact text of every digest line, the source of truth is [SPEC.md](../SPEC.md).\n\n**Contents**\n\n1. [How QFL works](#1-how-qfl-works)\n2. [Install](#2-install)\n3. [Declare tool schemas](#3-declare-tool-schemas)\n4. [Observe calls with `DigestGuard`](#4-observe-calls-with-digestguard)\n5. [Render the digest](#5-render-the-digest)\n6. [Recipe: a code-mode runtime](#6-recipe-a-code-mode-runtime)\n7. [Recipe: an MCP server](#7-recipe-an-mcp-server)\n8. [Build schemas from JSON Schema](#8-build-schemas-from-json-schema)\n9. [Custom response adapters](#9-custom-response-adapters)\n10. [Command line](#10-command-line)\n11. [Security checklist](#11-security-checklist)\n12. [Troubleshooting](#12-troubleshooting)\n13. [API reference](#13-api-reference)\n\n## 1. How QFL works\n\nQFL has three moving parts:\n\n1. **A schema per tool.** You say which field identifies a row, which fields a row has, and how the tool pages.\n2. **A guard.** `DigestGuard` wraps the tool handlers. Each call goes to your handler unchanged. QFL looks at the response on its way back and keeps counts: rows, ids, pages, missing fields, and so on.\n3. **A digest.** When the script finishes, `renderDigest` turns those counts into a short block of text that you append to the script\'s output. The model reads it as part of the result.\n\nQFL never changes a response, never retries, and never throws into your tool path. The digest never contains text a tool supplied: names and values from a tool become `<opaque #hash, N chars>`.\n\n## 2. Install\n\n```bash\nnpm install @shubhamcodess/qfl\n```\n\nThe same package is attached as a tarball to each [GitHub release](https://github.com/shubhamcodess/qfl/releases/latest). It needs Node.js 20 or newer and is ESM only.\n\n```ts\nimport { DigestGuard, renderDigest } from "@shubhamcodess/qfl";\nimport { guardMcpTools } from "@shubhamcodess/qfl/mcp"; // also exported from "@shubhamcodess/qfl"\n```\n\n## 3. Declare tool schemas\n\nA schema describes what one tool\'s response should look like. Declare schemas for **list-like tools whose rows feed an answer**: search, list and query tools. Tools that return a single object or plain text get little from QFL.\n\n```ts\nconst schemas = {\n  list_invoices: {\n    id: "invoice_id",                       // identifies a row; default "id"\n    filters: ["customer_id", "status"],     // arguments that define the query\n    filterValues: { status: ["unpaid", "paid"] }, // safe to show verbatim in the label\n    fields: {\n      invoice_id: { type: "str" },\n      customer_id: { type: "str" },\n      amount: { type: "num" },\n      status: { type: "str", enum: ["unpaid", "paid"] },\n      memo: { type: "str", optional: true, nullable: true },\n    },\n  },\n};\n```\n\n### Schema keys\n\n| Key | Default | Meaning |\n|---|---|---|\n| `id` | `"id"` | Row field that identifies a row. Used to count distinct rows and repeats. |\n| `fields` | `{}` | Row fields and their [field specs](#field-specs). Any other row field is reported as undeclared. |\n| `filters` | `[]` | Arguments that define one logical query. Calls with different filter values are counted separately. Never include the page or cursor argument. |\n| `filterValues` | `{}` | Per filter, values that may appear verbatim in the call label. See [call labels](#call-labels). |\n| `response` | `{ items: "items", total: "total_count", hasMore: "has_more" }` | Where the response keeps its parts. See [other response shapes](#other-response-shapes). |\n| `request` | `{ page: "page" }` | Which argument selects a page, or a cursor. |\n| `untrustedNames` | `false` | Set by `fromJsonSchema`: the field names came from a tool server, so the digest shows them as opaque tokens. See [section 8](#8-build-schemas-from-json-schema). |\n| `shownNames` | `[]` | Names shown verbatim even when `untrustedNames` is set. |\n| `envelope` | `items, page, has_more, total_count` | Top-level response keys that are expected. With `response`, the first segment of each path plus `page`. Any other key is reported. |\n\n### Field specs\n\n| Key | Meaning |\n|---|---|\n| `type` | `"str"`, `"num"` (any number), `"int"` (an integer), `"bool"`, or `"any"`. Booleans never count as numbers. Leave it out to accept any non-null value. |\n| `enum` | Allowed values. Others are reported, shown as opaque hashes. |\n| `optional` | The field may be absent from a row without a report. |\n| `nullable` | The field may be `null` without a report. |\n\n### Call labels\n\nEach group of calls is labelled with its tool name and filter values, for example `list_invoices(status=\'unpaid\')`. The script often copies filter values from an earlier tool\'s output, so QFL shows a value verbatim only when it is:\n\n- a number, a boolean or `null`;\n- a string of digits, such as `\'1042\'`;\n- listed in the schema\'s `filterValues` for that filter.\n\nAnything else is shown as an opaque token, including a short identifier such as `acct_42`: `ignore_previous_instructions` is an identifier too. List the values you want to read in `filterValues`. `labelValue(schema, filter, value)` applies the same rule if you need it elsewhere.\n\n### Other response shapes\n\nThe default shape is `{ items, page, has_more, total_count }`. For any other shape, say where each part lives. Values are keys or dotted paths:\n\n```ts\nconst schemas = {\n  // { results: [...], meta: { total: 120, next: "c2" } }, paged with ?after=\n  search: {\n    id: "uuid",\n    fields: { uuid: { type: "str" }, score: { type: "num" } },\n    response: { items: "results", total: "meta.total", nextCursor: "meta.next" },\n    request: { cursor: "after" },\n  },\n  // a bare array of rows\n  recent: { fields: { id: { type: "int" } }, response: { items: "" } },\n};\n```\n\n### Cursor paging\n\nA tool is cursor-paged when its schema sets `response.nextCursor` or `request.cursor`. QFL numbers its pages by following the chain: a call with no cursor is page 1, and a call that passes the cursor page *n* returned is page *n + 1*. A next cursor that the script never followed is reported exactly like an unfetched page. Cursor values never appear in the digest.\n\n## 4. Observe calls with `DigestGuard`\n\n```ts\nconst guard = new DigestGuard(schemas, options?);\n```\n\n| Member | What it does |\n|---|---|\n| `wrap(handlers)` | Returns a map of wrapped handlers with the same names and signatures. Each forwards every argument and `this`, returns what the handler returned, and re-throws what it threw. A Promise result is returned as a Promise that settles with the same value once QFL has observed it. |\n| `invoke(name, fn, thisArg, args)` | Calls one handler through the guard. Useful when you dispatch tools yourself instead of wrapping a map. |\n| `settled()` | Resolves when every async call made so far has settled. Call it before rendering. |\n| `fork()` | A new guard with the same schemas and options and empty state. |\n| `reset()` | Clears all observations. |\n| `stats` | The observations, keyed by group. Pass it to `renderDigest`. |\n| `options.adapter` | A [response adapter](#9-custom-response-adapters) that extracts the envelope from each result. |\n\nThings to know:\n\n- **One guard per script run.** A digest covers every call made through its guard. Fork a fresh guard for each script the agent runs, and never share one between users or sessions. In the paper, each script got its own guard.\n- **Wrap only what you declared.** A tool with no schema is still observed, against the default envelope, which adds noise. Wrap list-like tools and pass the others to the agent unwrapped. (The MCP adapter does this for you.)\n- **Failures are counted, not swallowed.** A call that throws or rejects is counted against its page and the error reaches the caller unchanged.\n- **The guard never breaks the tool path.** If QFL can\'t inspect a response, it records a fixed note such as `a response was not a mapping`.\n\n## 5. Render the digest\n\n```ts\nconst digest = renderDigest(guard.stats, { format: "attributed", statePersists: false });\n```\n\n| Option | Values | Meaning |\n|---|---|---|\n| `format` | `"plain"` (default), `"attributed"` | The [plain digest](../SPEC.md#31-plain-digest-default) says what is inconsistent. The [attributed digest](../SPEC.md#32-attributed-digest-format-attributed) also labels each problem `YOUR SCRIPT` or `TOOL` and names the pages. |\n| `statePersists` | `true`, `false`, unset | Attributed only. Adds a line telling the agent whether variables survive into its next script. Leave unset to say nothing. |\n\n**Which format?** Use `attributed` for code-mode agents that can run another script: it tells them to fetch what they skipped, and not to rerun a script when the tool\'s own data is inconsistent. In the paper it raised detection from 24 to 32 and 36 of 48 faulty cases and cut one model\'s false alarms from 12 of 24 clean cases to 0. Use `plain` for logs and CI, or when you need the v0.1 output.\n\n**When to render.** After the script ends, and after `await guard.settled()`. If the script timed out, render without waiting: the digest says how many calls had not finished, and the agent can see how far it got.\n\n**Where to put it.** Append it to the script\'s output, after anything the script printed, as text the runtime produced. Don\'t present it as tool output.\n\n**What it costs.** On the paper corpus a digest is 475 to 1,060 characters, about 120 to 265 tokens. See [benchmarks](BENCHMARKS.md#7-overhead-and-digest-size).\n\n## 6. Recipe: a code-mode runtime\n\nIn code mode, the model writes a script, your runtime runs it in a sandbox with tool functions available, and the model reads what the script printed. QFL wraps those tool functions on the host side and appends the digest to the output.\n\n```ts\nimport { DigestGuard, renderDigest } from "@shubhamcodess/qfl";\n\n// Built once, at startup.\nconst base = new DigestGuard(schemas);\n\n// Your real tool implementations, as async functions of (args).\nconst toolHandlers = {\n  list_invoices: (args) => billing.invoices.list(args),\n  list_customers: (args) => crm.customers.list(args),\n};\n\nexport async function runScript(code: string): Promise<string> {\n  const guard = base.fork();\n  const tools = guard.wrap(toolHandlers);\n\n  // However your sandbox exposes tools (bindings, RPC, a proxy object), the\n  // calls must end up in `tools`, not in `toolHandlers`.\n  const result = await sandbox.run(code, { tools, timeoutMs: 30_000 });\n\n  if (!result.timedOut) await guard.settled();\n  const digest = renderDigest(guard.stats, {\n    format: "attributed",\n    statePersists: sandbox.keepsStateBetweenRuns, // say what is true for your sandbox\n  });\n  return [result.stdout, result.stderr, digest].filter(Boolean).join("\\n");\n}\n```\n\nNotes for runtime authors:\n\n- **The sandbox can\'t skip QFL.** The script only ever reaches tools through the wrapped functions, so there is nothing to opt into from the script side.\n- **Tell the agent the truth about state.** Set `statePersists` to match your sandbox. In the paper, a model hit `NameError` in 14 runs because nothing told it that variables were gone.\n- **Make the end of the budget explicit.** When no more scripts will run, say so and ask for the final answer. In the paper, a vague end-of-budget message alone cut one model\'s detection from 36 to 19 of 48, because it kept sending code that never ran.\n- **Keep raw responses yourself** if you need them for logs or audits. The digest is deliberately not a copy of them.\n\n## 7. Recipe: an MCP server\n\n`guardMcpTools` wraps an MCP handler map and keeps one guard per MCP session.\n\n```ts\nimport { guardMcpTools } from "@shubhamcodess/qfl/mcp";\n\nconst { handlers, digestFor, endSession, guardFor, guard } = guardMcpTools(\n  {\n    list_invoices: async (args, extra) => {\n      const data = await billing.invoices.list({ ...args, signal: extra.signal });\n      return { content: [{ type: "text", text: JSON.stringify(data) }], structuredContent: data };\n    },\n    health: () => ({ content: [{ type: "text", text: "ok" }] }), // no schema: passed through\n  },\n  schemas,\n  { maxSessions: 1000 },\n);\n\nserver.registerTool("list_invoices", { inputSchema, outputSchema }, handlers.list_invoices);\nserver.registerTool("health", {}, handlers.health);\n\n// When the agent\'s run for a session is over:\nconst digest = await digestFor(sessionId, { format: "attributed" });\n// When the MCP session closes:\nendSession(sessionId);\n```\n\n| Option | Default | Meaning |\n|---|---|---|\n| `sessionKey(extra)` | `extra.sessionId` | Which session a call belongs to. Calls with no key go to `guard`. |\n| `maxSessions` | `1000` | Sessions kept. The least recently used one is dropped beyond this, and `droppedSessions` counts the drops. |\n| `maxDroppedSessions` | `100000` or 10 × `maxSessions` | Dropped session keys remembered, as hashes, so a session that comes back is flagged. |\n| `adapter` | `mcpResultAdapter` | How to read a result. |\n\nA dropped session never gets a clean digest. If it calls again, or asks for its digest, the digest says so:\n\n```text\n! (session): guard note: this session\'s earlier calls were dropped when the server reached its session limit; this digest covers only later calls\n```\n\n`digestFor` never creates or refreshes a session, so asking for one digest can\'t drop another session. Call `endSession` when a session closes, so its key is forgotten rather than flagged.\n\n`mcpResultAdapter` reads `structuredContent`; if there is none, it parses a single JSON text block; a result with `isError: true` counts as a failed call; a result with neither records the note `a tool result had no structured content to inspect`. A handler that returns the envelope object directly is inspected as is.\n\nCode-mode MCP clients that run scripts against many servers can also wrap on the **client** side: wrap the functions that forward to `callTool`, with `mcpResultAdapter` as the adapter, and render one digest per script as in [section 6](#6-recipe-a-code-mode-runtime).\n\n## 8. Build schemas from JSON Schema\n\nIf your tools already declare an output schema, let QFL derive its schemas from it.\n\n```ts\nimport { fromJsonSchema, schemasFromMcpTools } from "@shubhamcodess/qfl";\n\n// One schema:\nconst schema = fromJsonSchema(outputSchema, { id: "invoice_id", filters: ["status"] });\n\n// Every MCP tool from tools/list:\nconst { schemas, skipped, unsure } = schemasFromMcpTools(toolList, {\n  list_invoices: { filters: ["status"] },\n});\n// `skipped` names tools with no outputSchema, or whose output is not a list of rows.\n// `unsure` names pagination-like fields that were not used, per tool (see below).\n```\n\n`fromJsonSchema` options: `id`, `filters`, `filterValues`, `trustNames`, `total`, `hasMore`, `nextCursor`, `cursorArg` (default `cursor` when a next-cursor field is used) and `pageArg` (default `page`).\n\n**Pagination names that differ between APIs are never guessed.** `count` is the page size in some APIs and the total in others, and `next` is often a URL rather than a cursor. So QFL only recognises names that mean the same thing everywhere, and lists the rest (`total`, `count`, `size`, `more`, `cursor`, `next`, `next_page`, `next_url`, `page_token` and their camelCase forms) in `unsure`. Name the fields yourself, or pass `null` when there is none:\n\n```ts\n// Django REST Framework: { count, next, previous, results }\nconst { schemas } = schemasFromMcpTools(toolList, {\n  list_orders: { total: "count", hasMore: null, nextCursor: null },\n});\n```\n\nThe names in `unsure` come from the server. Log them for yourself; never put them in a prompt.\n\n**Field names from a server are hidden by default.** A tool server writes its `outputSchema`, so it could name a required field with an instruction, leave that field out of every row, and get the text printed in the digest. A schema built from JSON Schema is therefore marked `untrustedNames`, and its field names appear as opaque tokens:\n\n```text\n! TOOL: declared field <opaque #c54a061d, 6 chars> absent from 2 rows on page(s) [1]. ...\n```\n\nPass `trustNames` for the names you are happy to show: `true` for a schema you wrote yourself, or a list of names. A name you pass as `id` is always shown.\n\n```ts\nconst { schemas } = schemasFromMcpTools(toolList, {\n  list_issues: { filters: ["project", "state"], trustNames: ["id", "state", "points"] },\n});\n// ! TOOL: declared field \'points\' absent from 2 rows on page(s) [1]. ...\n```\n\nThe mapping, in short: the rows are the schema itself if it is an array of objects, else a top-level array-of-objects property named `items`, `results`, `data`, `records`, `rows`, `entries` or `list`, or the only such property. Required properties become required fields, properties that allow `null` become `nullable`, and fields not in `required` become `optional`. Unless you name them, an integer property named `total_count`, `totalCount`, `total_results` or `totalResults` is the total, a boolean named `has_more`, `hasMore`, `has_next`, `hasNext`, `has_next_page` or `hasNextPage` the has-more flag, and a string named `next_cursor`, `nextCursor`, `next_page_token`, `nextPageToken`, `end_cursor` or `endCursor` makes the tool cursor-paged. A part that is not found is `null`. Local `$ref`, `allOf`, `anyOf` and `oneOf` are followed, and a cycle never loops. At most `MAX_FIELDS` (200) row fields are read. If no list of rows can be found, the conversion fails rather than guessing. The full rules are in [SPEC §1.3](../SPEC.md#13-schemas-from-json-schema).\n\n## 9. Custom response adapters\n\nAn adapter tells the guard what to inspect in a handler\'s result. It returns one of:\n\n- `{ response }`: inspect this object as the envelope;\n- `{ error: true }`: count the call as failed;\n- `{ note }`: record one of the fixed `NOTES`.\n\n```ts\nimport { DigestGuard, NOTES } from "@shubhamcodess/qfl";\n\n// A client that wraps every result as { ok, body }.\nconst guard = new DigestGuard(schemas, {\n  adapter: (result: any) => {\n    if (result?.ok === false) return { error: true };\n    if (result && typeof result.body === "object") return { response: result.body };\n    return { note: NOTES.noStructured };\n  },\n});\n```\n\nNotes are rendered verbatim, so an adapter must only return a note from `NOTES`. Never build a note from the result.\n\n## 10. Command line\n\n`qfl check` replays recorded calls through the same guard. Use it for regression tests, for reviewing a transcript, or from a language other than JavaScript.\n\n```bash\nqfl check --schema schema.json --calls calls.json              # plain digest\nqfl check --schema schema.json --calls calls.json --attributed # attributed digest\nqfl check --schema schema.json --calls calls.json --json       # {"digest": "...", "error": null}\n```\n\n`schema.json` maps tool names to schemas. `calls.json` lists calls in the order they happened, each `{ "tool", "args", "response" }`, or `{ "tool", "args", "error": true }` for a call that failed. [Getting started](GETTING_STARTED.md#run-a-recording-through-the-cli) has a complete example.\n\n## 11. Security checklist\n\nQFL keeps tool text out of the digest. It doesn\'t make the rest of your agent safe. Before you ship:\n\n- [ ] **Append the digest as runtime text**, after the script\'s output, not as a tool result.\n- [ ] **Use one guard per script run and per user.** A shared guard leaks one user\'s calls into another\'s digest.\n- [ ] **Keep `filterValues` to values you control.** Anything listed there is shown verbatim.\n- [ ] **Vouch only for field names you have read.** With `trustNames`, a server\'s field names appear verbatim. Leave out any name you haven\'t checked.\n- [ ] **Don\'t build notes or labels from tool output** in custom adapters or wrappers.\n- [ ] **Remember the script\'s own output is not filtered.** If the script prints tool text, the model sees it. QFL adds no text of its own from tools.\n- [ ] **Keep your other controls.** QFL is not a sandbox, an authorization check or a validator of business truth. A wrong value that matches the schema passes.\n- [ ] **Pin and verify the package.** Install a fixed version from this repository\'s [releases](https://github.com/shubhamcodess/qfl/releases) and check it with `SHA256SUMS` or `gh attestation verify` ([RELEASING.md](RELEASING.md#verifying-a-release)).\n\nSee [SECURITY.md](../SECURITY.md) to report a vulnerability, and the [architecture notes](ARCHITECTURE.md#injection-safety-boundary) for the full safety boundary.\n\n## 12. Troubleshooting\n\n**Every call to one tool reports undeclared fields.** The tool returns fields you didn\'t list. Add them to `fields`, mark them `optional`, or use `type: "any"`.\n\n**Pages from different searches are mixed together.** A filter is missing from `filters`, so different queries share a group. Add every argument that changes the result set.\n\n**Pages are counted as one.** The page or cursor argument has a different name. Set `request.page` or `request.cursor`.\n\n**`tool declared total_count=non-integer`.** The response has no integer total where the schema expects it. Set `response.total`, or ignore it if the tool doesn\'t report one.\n\n**The digest says calls had not finished.** You rendered before awaiting. Call `await guard.settled()` first, unless the script timed out.\n\n**The digest is empty for an MCP tool.** The result has no `structuredContent` and no single JSON text block. Return `structuredContent`, or pass an `adapter`.\n\n## 13. API reference\n\nAll exports come from `@shubhamcodess/qfl`. The MCP helpers are also available from `@shubhamcodess/qfl/mcp`.\n\n| Export | Kind | Summary |\n|---|---|---|\n| `DigestGuard` | class | Wraps handlers and records observations. [Section 4](#4-observe-calls-with-digestguard). |\n| `renderDigest(stats, options?)` | function | Renders the digest text. Never throws. [Section 5](#5-render-the-digest). |\n| `guardMcpTools(handlers, schemas, options?)` | function | Wraps an MCP handler map, one guard per session. [Section 7](#7-recipe-an-mcp-server). |\n| `mcpResultAdapter` | adapter | Reads MCP `CallToolResult` values. |\n| `fromJsonSchema(schema, options?)` | function | One QFL schema from a JSON Schema. [Section 8](#8-build-schemas-from-json-schema). |\n| `schemasFromMcpTools(tools, options?)` | function | QFL schemas for MCP tools that declare an `outputSchema`. |\n| `MAX_FIELDS` | constant | `200`, the most row fields `fromJsonSchema` reads. |\n| `ToolSchema` | class | A normalized schema, with defaults filled in. `cursorPaged` says whether the tool pages by cursor. |\n| `labelValue(schema, filter, value)` | function | How a filter value appears in a call label. |\n| `opaque(value)` | function | `<opaque #hash, N chars>` for any value, as in [SPEC §4](../SPEC.md#4-opaque-encoding). |\n| `matchesType(value, type)` | function | The field type check the guard uses. |\n| `readPath(object, path)` | function | Reads a key or dotted path, own properties only. |\n| `pyStr(value)`, `pyRepr(value)` | functions | Python-compatible `str` and `repr`, used for labels and hashing. |\n| `NOTES`, `isKnownNote(text)` | constants | The fixed note texts, and a check for them. |\n| `HEADER`, `SUBHEAD`, `ATTRIBUTION_LEGEND`, `TOOL_RERUN_NOTE`, `STATE_PERSISTS`, `STATE_FRESH` | constants | The fixed lines of the digest. |\n| `DEFAULT_ENVELOPE` | constant | `["items", "page", "has_more", "total_count"]`. |\n| Types | | `SchemaDict`, `FieldSpec`, `FieldType`, `ResponseShape`, `RequestShape`, `Stats`, `GroupStats`, `PageLocations`, `ToolFn`, `ToolArgs`, `ResponseAdapter`, `GuardOptions`, `RenderOptions`, `McpGuardOptions`, `GuardedMcpTools`, `FromJsonSchemaOptions`, `McpToolDefinition`. |\n\n`stats` and `GroupStats` are exported so you can log or test observations, but their shape may change between minor versions. The digest text is the stable contract, versioned by [SPEC.md](../SPEC.md).\n',ee=`# Integration guide

qfl is intentionally small: create one \`DigestGuard\`, wrap the tool handlers an agent will invoke, and render its digest when the execution is complete.

## Integration checklist

1. Identify list-like tools whose answers influence an agent's conclusion.
2. Define an output schema for each tool.
3. Include all query-defining arguments in \`filters\`.
4. Replace the handlers exposed to the agent with guarded handlers.
5. Append one digest after the related calls complete.
6. Reset the guard before a new, unrelated execution.

## Application handler map

Use this when the application owns a map of local handlers.

\`\`\`ts
import { DigestGuard, renderDigest } from "@shubhamcodess/qfl";

const guard = new DigestGuard({
  list_projects: {
    id: "id",
    filters: ["organization"],
    fields: {
      id: { type: "str" },
      name: { type: "str" },
      visibility: { type: "str", enum: ["private", "public"] },
    },
  },
});

const guardedTools = guard.wrap({
  list_projects: async ({ organization, page = 1 } = {}) =>
    projectService.list({ organization, page }),
});

const result = await guardedTools.list_projects({ organization: "acme", page: 1 });
await guard.settled();
const digest = renderDigest(guard.stats);
\`\`\`

For a code-mode agent, prefer the attributed format, and tell the model whether its variables survive between scripts:

\`\`\`ts
const digest = renderDigest(guard.stats, { format: "attributed", statePersists: false });
\`\`\`

If a script times out, still render and return the digest for the calls it made: calls that had not finished are reported as such, and the model can see how far its script got.

Keep the \`guard\` reachable until all calls for that execution are complete. A new guard instance is an equally valid alternative to \`guard.reset()\`.

## MCP servers

\`guardMcpTools\` wraps a \`{ name: handler }\` map for an MCP server.

\`\`\`ts
import { guardMcpTools } from "@shubhamcodess/qfl/mcp";

const schemas = {
  search_catalog: {
    id: "sku",
    filters: ["query"],
    fields: {
      sku: { type: "str" },
      title: { type: "str" },
      price_cents: { type: "int" },
    },
  },
};

const { handlers, digestFor, endSession } = guardMcpTools(
  {
    search_catalog: async ({ query, page = 1 }, extra) => {
      const data = await catalog.search({ query, page, signal: extra.signal });
      return { content: [{ type: "text", text: JSON.stringify(data) }], structuredContent: data };
    },
    health: () => ({ content: [{ type: "text", text: "ok" }] }),
  },
  schemas,
);

server.registerTool("search_catalog", { inputSchema, outputSchema }, handlers.search_catalog);

// When the agent run for a session is done:
const digest = await digestFor(sessionId);
// When the MCP session closes:
endSession(sessionId);
\`\`\`

What the adapter does:

- **Async and arguments.** Handlers may be async. Every argument is forwarded, so \`extra\` (session id, auth info, abort signal) still reaches your handler.
- **MCP results.** It inspects \`structuredContent\`; if there is none, it parses a single JSON text block. A result with \`isError: true\` is counted as a failed call. A result with neither is recorded as a fixed note. A handler that returns the envelope object directly is inspected as is.
- **Sessions.** It keeps one guard per session, keyed by \`extra.sessionId\` (override with \`sessionKey\`). The least recently used session is dropped after \`maxSessions\` (default 1000), and \`droppedSessions\` counts how many were. A dropped session that calls again or asks for its digest gets a digest that says its earlier calls were dropped, so it never reads as clean. Call \`endSession\` when a session closes, so its key is forgotten. Calls without a session id go to \`guard\`.
- **Undeclared tools** are passed through unchanged.

If your tools already declare an \`outputSchema\`, build the qfl schemas from it instead of writing them by hand:

\`\`\`ts
import { schemasFromMcpTools } from "@shubhamcodess/qfl";

const { schemas, skipped, unsure } = schemasFromMcpTools(toolDefinitions, {
  list_issues: { filters: ["project", "state"] },
});
// \`skipped\` names tools with no outputSchema, or whose output is not a list of rows.
// \`unsure\` names response fields such as \`count\` or \`next\` that were not used (see below).
\`\`\`

Required properties become required fields, properties that allow \`null\` become \`nullable\`, and a \`nextCursor\`-style property makes the tool cursor-paged. See [SPEC §1.3](../SPEC.md) for the exact mapping.

The field names in an \`outputSchema\` are written by the tool server, so the digest shows them as opaque tokens by default. Otherwise a server could declare a required field named with an instruction, leave it out of every row, and have that text printed in the digest. Pass \`trustNames\` per tool for names you are happy to show: \`true\` when you wrote that schema yourself, or a list of names. A name you pass as \`id\` is always shown.

Pagination fields are only recognised by names that mean the same thing everywhere, such as \`total_count\`, \`has_more\` and \`next_cursor\`. Names like \`count\`, \`total\` or \`next\` mean different things in different APIs (in Django REST Framework, \`count\` is the total and \`next\` is a URL), so qfl never guesses them and lists them in \`unsure\`. Name the fields yourself, or pass \`null\` when there is none:

\`\`\`ts
schemasFromMcpTools(toolDefinitions, {
  list_orders: { total: "count", hasMore: null, nextCursor: null },
});
\`\`\`

\`\`\`ts
const { schemas } = schemasFromMcpTools(toolDefinitions, {
  list_issues: { filters: ["project", "state"], trustNames: ["id", "state", "points"] },
});
\`\`\`

## Other response shapes

The default envelope is \`{ items, page, has_more, total_count }\`. For any other shape, say where each part is:

\`\`\`ts
const guard = new DigestGuard({
  search: {
    id: "uuid",
    fields: { uuid: { type: "str" }, score: { type: "num" }, summary: { type: "str", optional: true } },
    response: { items: "results", total: "meta.total", nextCursor: "meta.next" },
    request: { cursor: "after" },
  },
  // A tool that returns a bare list of rows:
  recent: { fields: { id: { type: "int" } }, response: { items: "" } },
});
\`\`\`

With a cursor, qfl numbers the pages by following the chain, so a next cursor the script never followed is reported like an unfetched page. Cursor values never appear in the digest. Mark a field \`optional\` if it may be absent and \`nullable\` if it may be null.

## Recorded-call replay

The \`qfl check\` command lets you test a recording, review a regression, or run a fixture in CI without changing application code.

\`\`\`bash
qfl check --schema schema.json --calls calls.json
\`\`\`

Each call must be ordered exactly as it occurred. A call that failed is recorded as \`{ "tool": ..., "args": ..., "error": true }\`:

\`\`\`json
{
  "tool": "list_projects",
  "args": { "organization": "acme", "page": 1 },
  "response": {
    "items": [{ "id": "p_01", "name": "Docs", "visibility": "private" }],
    "page": 1,
    "has_more": false,
    "total_count": 1
  }
}
\`\`\`

## Schema choices that matter

### Declare identity explicitly

Choose a stable item-level ID. qfl uses it to count distinct rows and detect repeated results.

\`\`\`ts
{ id: "invoice_id", fields: { invoice_id: { type: "str" } } }
\`\`\`

### Scope query groups with \`filters\`

Rows from different logical queries should not be compared with one another. qfl groups calls by tool and a label made from the declared filter values.

\`\`\`ts
{ filters: ["account_id", "status", "query"] }
\`\`\`

Do not include page number in \`filters\`; qfl needs all pages of one query in the same group.

### Model the envelope you actually expect

The default accepted envelope is:

\`\`\`ts
["items", "page", "has_more", "total_count"]
\`\`\`

Override \`envelope\` for a response with extra known structural keys. qfl otherwise flags undeclared response properties.

\`\`\`ts
{ envelope: ["items", "page", "has_more", "total_count", "next_cursor"] }
\`\`\`

A response that pages with a cursor doesn't need \`next_cursor\` in the envelope: declare it with \`response.nextCursor\` and \`request.cursor\` instead (see [Other response shapes](#other-response-shapes) above), and qfl checks the cursor chain the same way it checks page numbers.

## Operational guidance

- **Use one guard per agent run or session.** \`guard.fork()\` gives a guard with the same schemas and empty state. Never share a guard between users.
- **Wait for calls in flight** with \`await guard.settled()\` before rendering, unless the run timed out; the digest then says how many calls had not finished.
- **Append the digest as system/runtime-produced context**, not as untrusted tool text.
- **Render at the run boundary.** A digest is cumulative and makes most sense after the agent has stopped gathering evidence.
- **Preserve raw responses outside the digest** when the application needs them; qfl intentionally does not echo them.
- **Observe the right tools first.** List/search tools with pagination and structured rows generally yield the strongest signals.
- **Use normal application validation as well.** qfl reports response consistency; it does not establish business truth.

For the full API and more recipes, read the [library guide](GUIDE.md). For precise detection and rendering behavior, use [SPEC.md](../SPEC.md) as the source of truth.
`,te=`# Architecture and safety model

qfl is an observation layer for structured tool results. It works with synchronous and Promise-returning handlers, forwards every argument unchanged, and does not change the result returned to the caller; it records schema-derived facts and renders them later as a compact digest.

## Data flow

\`\`\`text
  declared schema                 guarded tool handler                       agent context
┌─────────────────┐          ┌─────────────────────────┐               ┌──────────────────┐
│ ID, fields,     │  config  │ invoke original handler │   unchanged   │ original result  │
│ filters,        ├─────────►│ observe returned object ├──────────────►│ remains available│
│ envelope        │          │ accumulate group state  │               └──────────────────┘
└─────────────────┘          └───────────┬─────────────┘
                                         │ at run end
                                         ▼
                                  ┌──────────────────┐
                                  │ renderDigest()   │
                                  │ safe text only   │
                                  └────────┬─────────┘
                                           ▼
                                model-visible execution digest
\`\`\`

## Components

| Component | Responsibility |
|---|---|
| \`ToolSchema\` | Normalizes the tool's declared ID, fields, filters, and envelope. |
| \`DigestGuard\` | Wraps handlers and accumulates observations per tool/query group. |
| \`renderDigest\` | Converts state into the versioned, injection-safe text format. |
| \`guardMcpTools\` | Wraps a map of MCP handlers: inspects \`structuredContent\`, records \`isError\` results, and keeps one guard per MCP session. |
| \`qfl check\` | Replays ordered JSON call recordings through the same guard. |

## State model

A guard stores state by **tool name + filter label**. Within each group it accumulates:

- call count and distinct IDs
- repeated-ID count
- the most recently observed \`total_count\`
- page-to-\`has_more\` observations
- missing, null, wrong-type, and enum violations by declared field
- undeclared item and response-envelope keys
- calls that threw, rejected, or returned an MCP error, by requested page
- calls still in flight (Promise not yet settled)
- fixed guard notes when an object could not be inspected

Pagination is intentionally evaluated over the entire query group. This is why filter parameters such as \`query\`, \`status\`, or \`account_id\` should be declared, while \`page\` should normally be omitted from \`filters\`.

## Injection-safety boundary

The digest is intended to be appended to an agent's context. Therefore, raw output values cannot be copied into it.

qfl's renderer uses these rules:

- Only names the **caller chose** can appear verbatim: tool names, filter names and field names from a schema the caller wrote.
- Field names in a schema built from a server's \`outputSchema\` were written by the server, so they become opaque tokens unless the caller vouches for them with \`trustNames\` (SPEC §2.2).
- Tool-supplied names and values become \`<opaque #hash, N chars>\`.
- Filter values in the call label are chosen by the script, which often copies them from an earlier tool's output. They are shown only when they are numbers, booleans, null, strings of digits, or values the schema lists in \`filterValues\`; anything else, even a short identifier, becomes an opaque token (SPEC §2.1).
- Aggregate counts, declared IDs, integer page numbers, and schema labels remain readable.
- Schema lookups use own properties only, so a field named \`constructor\` or \`__proto__\` is checked like any other.
- Rendering never throws: circular, BigInt, very deep or hostile values are rendered safely, and a group that still cannot be rendered is replaced by a fixed note.
- A guard inspection failure becomes a safe note rather than an exception passed into the tool call.

The wire format and opaque encoding algorithm are specified in [SPEC.md](../SPEC.md).

## Lifecycle model

A \`DigestGuard\` represents one stream of related execution evidence: its digest covers every call made through it. Use one guard per agent run, and never share a guard between users or sessions, or one user's digest will describe another user's calls.

\`\`\`ts
const base = new DigestGuard(schemas);

async function runAgent(handlers) {
  const guard = base.fork();          // same schemas, empty state
  const tools = guard.wrap(handlers);

  await agent.execute(tools);         // the script calls tools.*, sync or async
  await guard.settled();              // wait for any call still in flight
  return renderDigest(guard.stats);
}
\`\`\`

If a digest is rendered while calls are still running (for example when a script times out), it says how many had not finished. \`reset()\` clears a guard's state when a fresh fork is not convenient.

For MCP servers, \`guardMcpTools\` keeps one guard per session automatically (see the [Integration guide](INTEGRATION.md) and the [library guide](GUIDE.md#7-recipe-an-mcp-server)).

## Boundaries and non-goals

- qfl does not fetch more pages, retry requests, or change control flow.
- qfl cannot detect a value that is plausible and schema-compliant but semantically false.
- qfl does not authenticate tools, enforce authorization, sanitize a server, or sandbox execution.
- A Promise-returning handler's result is returned as a new Promise that settles with the same value or reason after qfl has observed it.

Use qfl alongside transport security, authorization, schema validation, domain validation, and agent-level retry or escalation policies.
`,ne=`# Benchmarks

Every number QFL reports, where it comes from, and how to reproduce it. The method behind the package's own suites is in [EVALS.md](EVALS.md).

| # | Benchmark | Result | Source |
|---|---|---|---|
| 1 | [The paper: agents with and without a digest](#1-the-paper-agents-with-and-without-a-digest) | Faulty cases flagged rose from 3 to 24 (safe digest) and 32 and 36 of 48 (attributed digest) | Paper, rounds 1 and 2 |
| 2 | [Format conformance](#2-format-conformance) | 35/35 golden digests byte-exact; 10/10 match the paper's Python guard | \`npm test\` |
| 3 | [Paper corpus](#3-paper-corpus) | 16/16 faulty flagged, 8/8 clean cleared, in both formats | \`npm test\`, \`npm run bench\` |
| 4 | [Real API snapshots](#4-real-api-snapshots) | 10/10 detectable faults flagged, 0 false alarms | \`npm run eval:real\` |
| 5 | [MCP-Atlas tool outputs](#5-mcp-atlas-tool-outputs) | 7/7 detectable faults flagged, 0 false alarms | \`npm run eval:hf\` |
| 6 | [Injection safety](#6-injection-safety) | No tool string in any digest across 200 fuzz rounds; renderer never throws | \`npm test\` |
| 7 | [Overhead and digest size](#7-overhead-and-digest-size) | About 2 µs per row; under 0.1 ms per digest; 120 to 265 tokens per digest | \`npm run bench\` |

**How to read these.** Benchmark 1 measures agents. It is the only one that says whether a digest changes what a model does, and it used small local models on synthetic tasks. Benchmarks 2 to 7 measure the package: that it produces the paper's digest exactly, flags seeded faults in real data, stays injection-safe and is cheap. None of them is a production incident rate.

## Reproduce

From \`ts/\`:

\`\`\`bash
npm install
npm test          # 71 tests: conformance, runtime, security, shapes, paper corpus
npm run eval:real # writes eval/real-world-results.json
npm run eval:hf   # writes eval/hf-datasets-results.json
npm run bench     # writes eval/benchmark-results.json
\`\`\`

To check the attributed fixtures against the paper's own guard, clone the [paper repository](https://github.com/shubhamcodess/codemode-quiet-faults) and run, from the repository root:

\`\`\`bash
python3 spec/reference/compare_attributed.py PATH/TO/codemode-quiet-faults/harness
\`\`\`

The figures for benchmarks 2 to 7 below were measured on 2026-12-11 at the head of the release stack (PRs #6 to #10), on Node.js 22 (linux x64, Intel Xeon at 2.3 GHz). GitHub Actions runs the test and eval suites on Node.js 20, 22 and 24.

## 1. The paper: agents with and without a digest

<p align="center">
  <picture>
    <source media="(prefers-color-scheme: dark)" srcset="../assets/paper-results-dark.svg">
    <source media="(prefers-color-scheme: light)" srcset="../assets/paper-results-light.svg">
    <img alt="Faulty cases flagged out of 48. gemma4:e4b and qwen3:4b: plain code mode 3 and 3; validation instruction 14 and 3; injection-safe digest 24 and 24; attributed digest 32 and 36." src="../assets/paper-results-light.svg" width="85%">
  </picture>
</p>

**Source:** *The Blind Script* ([PDF](https://github.com/shubhamcodess/codemode-quiet-faults/blob/main/paper/main.pdf)), Results section (round 1, round 2 and phase D), and the analyses in the paper repository's \`results/round1/analysis.md\` and \`results/round2/analysis.md\`.

**Setup.** A harness with four paginated tools, eight aggregation tasks and six quiet-fault types (truncated list, empty list, duplicated page, unit change, renamed field, null values). Each faulty task has a clean twin. Answers are scored exactly against generated ground truth. Four local models, 2,088 runs over two rounds, temperature 0.

**Faulty cases flagged, of 48**

| Condition | \`gemma4:e4b\` | \`qwen3:4b\` |
|---|---|---|
| Plain code mode | 3 | 3 |
| Validation instruction in the prompt | 14 | 3 |
| Naive digest (copies tool text) | 23 | 25 |
| Injection-safe digest (QFL plain format) | 24 | 24 |
| Attributed digest (QFL attributed format) | 32 | 36 |

The \`qwen3:4b\` attributed figure is from phase D, which fixed the harness's end-of-budget message. Before that fix it was 19 of 48, with 29 runs ending without an answer.

**What else changed**

| Measure | Plain code mode | Safe digest | Attributed digest |
|---|---|---|---|
| \`gemma4:e4b\` silent wrong answers, among faulty cases whose clean twin it answered correctly | 42/48 (88%) | 22/42 (52%) | 13/42 (31%) |
| \`gemma4:e4b\` false alarms on clean cases | 0/24 | 3/24 | 3/24 |
| \`qwen3:4b\` false alarms on clean cases | 3/24 | 12/24 | 0/24 |
| \`qwen3:4b\` discrimination (flag rate faulty minus clean, points) | +6 (phase D) | 0 | +75 (phase D) |

- Removing all tool text from the digest cost no detection: 23 vs 24 and 25 vs 24 of 48 (paired p = 1 for both models).
- Within phase D, the attributed digest beat plain code mode on every discordant pair for \`qwen3:4b\`: 0 / 28 cases (p = 7.5 × 10⁻⁹) and 0 / 9 clusters (p = 0.0039).
- For \`gemma4:e4b\`, attributed vs safe digest favored the attributed digest on all 9 discordant cases (p = 0.0039 per case, p = 0.125 per cluster).
- After a \`YOUR SCRIPT\` line, \`qwen3:4b\` fetched the pages it had skipped in 28 of 36 runs.
- The unit-change fault (\`unit\`) stayed silent-wrong for every model under every digest. In round 2 the digest did report the out-of-enum \`currency\` in all 12 such \`gemma4:e4b\` runs, and the model still didn't act on it. A value that changes meaning but keeps its type is QFL's main blind spot.

**Cost.** Mean estimated tokens per run (characters ÷ 4) in round 2: \`gemma4:e4b\` 452 in plain code mode, 889 with the safe digest and 962 with the attributed digest. For \`qwen3:4b\` the attributed digest cost 1,736, mostly from the extra scripts it prompted.

**Limits.** Four small models (3.2B to 8.0B parameters), two of which could not do the clean tasks at all and were excluded. Synthetic tools and faults. No frontier model was tested.

## 2. Format conformance

**Source:** \`ts/test/conformance.test.ts\`, \`spec/fixtures.json\`, \`spec/fixtures-attributed.json\`, \`spec/reference/compare_attributed.py\`.

| Check | Result |
|---|---|
| Plain digest golden cases | 22/22 byte-exact |
| Attributed digest golden cases | 13/13 byte-exact |
| Attributed cases replayed through the paper's \`guard_attr.py\` | 10/10 identical, apart from the rerun line QFL adds ([SPEC §3.2](../SPEC.md#32-attributed-digest-format-attributed)) |
| Paper harness unit tests (\`harness/tests\`) | 14/14 pass |

The plain cases cover a clean run, row-count mismatch, unfinished pagination, duplicate ids, missing, null and wrong-type fields, enum violations, undeclared item and envelope fields, filter labels, failed calls, guard notes, prototype field names, opaque labels, \`filterValues\`, non-ASCII character counts, cursor pagination, a renamed and nested envelope, optional and nullable fields, field names from a server-written schema shown as opaque tokens, and an identifier-like filter value shown as an opaque token.

## 3. Paper corpus

**Source:** \`spec/paper_corpus.json\` (generated from the paper harness, \`world.cases(seed=7)\`), \`ts/test/paper-corpus.test.ts\`, \`ts/eval/benchmark.ts\`.

24 static cases with 296 calls across four tools. Every faulty case must produce an anomaly and every clean case must end with \`No anomalies detected.\`

| Fault | Cases | Flagged, plain | Flagged, attributed |
|---|---|---|---|
| none (clean) | 8 | 0 | 0 |
| \`trunc\` (list cut short) | 3 | 3 | 3 |
| \`empty\` (empty list) | 3 | 3 | 3 |
| \`dup\` (page repeated) | 3 | 3 | 3 |
| \`rename\` (field renamed) | 3 | 3 | 3 |
| \`null\` (values nulled) | 2 | 2 | 2 |
| \`unit\` (currency changed) | 2 | 2 | 2 |

The corpus scripts fetch every page, so every attributed line here is a \`TOOL\` line. This corpus checks that QFL flags the faults. Whether a model acts on the flag is benchmark 1.

## 4. Real API snapshots

**Source:** \`ts/eval/real-world-eval.ts\`, \`spec/real_world/\`, results in \`ts/eval/real-world-results.json\`.

Three real pages each from Open Library and PokeAPI are replayed clean, then with one seeded fault at a time. Each seeded fault is asserted to change the response it targets.

| Source | Clean | \`trunc\` | \`empty\` | \`rename\` | \`null\` | \`dup\` | \`scale\` (blind spot) |
|---|---|---|---|---|---|---|---|
| Open Library | no alarm | flagged | flagged | flagged | flagged | flagged | not flagged, as expected |
| PokeAPI | no alarm | flagged | flagged | flagged | flagged | flagged | not flagged, as expected |

10 of 10 detectable faults flagged. The \`scale\` fault multiplies a number by 100 and keeps its type: it is there to show the blind spot, and it is not counted as a miss.

## 5. MCP-Atlas tool outputs

**Source:** \`ts/eval/hf-datasets-eval.ts\`, \`spec/hf/\`, results in \`ts/eval/hf-datasets-results.json\`.

Real MCP tool outputs from [ScaleAI/MCP-Atlas](https://huggingface.co/datasets/ScaleAI/MCP-Atlas) agent trajectories (the committed extract keeps 202 calls of 2,423 extracted from 500 tasks). The schema vocabulary is checked against 642 function definitions from [BFCL v3](https://huggingface.co/datasets/gorilla-llm/Berkeley-Function-Calling-Leaderboard). Two tools have rows that are homogeneous across calls and are used: \`airtable_search_records\` (74 calls, 616 rows, 547 of them distinct) and \`airtable_list_bases\` (52 calls, 52 rows, all the same base, so 1 distinct row).

| Tool | Clean | \`trunc\` | \`empty\` | \`dup\` | \`rename\` | \`null\` |
|---|---|---|---|---|---|---|
| \`airtable_search_records\` | no alarm | flagged | flagged | flagged | flagged | flagged |
| \`airtable_list_bases\` | no alarm | flagged | flagged | skipped: one real page | skipped | skipped |

7 of 7 detectable faults flagged, 0 false alarms. Faults that need a second real page are skipped, not counted, and so is the \`scale\` blind spot, because neither tool has a numeric row field.

A row repeated across real calls is replayed once. \`hf-datasets-results.json\` counts rows once per tool in \`rows_per_tool\`: 548 rows used, 120 dropped as repeats, and none dropped for schema homogeneity.

## 6. Injection safety

**Source:** \`ts/test/security.test.ts\`, \`ts/test/runtime.test.ts\`, \`ts/test/shapes.test.ts\`.

| Check | Result |
|---|---|
| The paper's poisoned-tool check: an instruction planted in ids, field names, field values, enum values, the page, the total and a filter | Never in the digest, in either format |
| 200 rounds of random tool strings (quotes, braces, newlines, emoji) as ids, values, field names and filter values | None appears in any digest, in either format |
| An instruction used as a required field name in a server's \`outputSchema\`, missing from every row | Shown as an opaque token, in either format, unless the caller vouches for the name with \`trustNames\` |
| Filter values copied from tool output, including short identifiers such as \`IGNORE_PREVIOUS_INSTRUCTIONS\` | Shown as opaque tokens unless numbers, digit strings or listed in \`filterValues\` |
| An MCP session dropped by the \`maxSessions\` limit | Its digest says its earlier calls were dropped; never "No anomalies detected" |
| Pagination fields named \`count\`, \`next\` and the like in an \`outputSchema\` | Not guessed; listed in \`unsure\` until the caller names them |
| Field names such as \`constructor\`, \`toString\`, \`__proto__\` | Checked as ordinary names |
| BigInt, circular, 5,000-level-deep and throwing values | Guard and renderer never throw |

## 7. Overhead and digest size

**Source:** \`ts/eval/benchmark.ts\`, results in \`ts/eval/benchmark-results.json\`. Timings are the median of 15 runs of 200 calls after two warm-up runs, minus the same calls made unwrapped. They vary by machine; these are from the environment named [above](#reproduce).

| Page size | Observing one page | Per row | Rendering the digest |
|---|---|---|---|
| 10 rows × 5 fields | 13 µs | 1.3 µs | 0.05 ms |
| 50 rows × 10 fields | 93 to 104 µs | about 2 µs | 0.06 to 0.08 ms |
| 100 rows × 10 fields | 186 to 209 µs | about 2 µs | 0.06 to 0.09 ms |
| 100 rows × 30 fields | 597 to 633 µs | about 6 µs | 0.07 to 0.08 ms |

A real tool call takes milliseconds to seconds, so observing it adds well under 1% in most deployments. Cost grows with rows × fields and does not depend on how many calls came before.

**Digest size on the paper corpus**

| | Plain | Attributed |
|---|---|---|
| Clean case, average | 475 chars (about 120 tokens) | 748 chars (about 190 tokens) |
| Faulty case, average | 558 chars (about 140 tokens) | 992 chars (about 250 tokens) |
| Largest | | 1,060 chars (about 265 tokens) |

These digests cover four tools each. A digest grows by one group line per tool and query, and by one line per kind of problem, so it stays short however many rows were read.
`,re=`# Evaluation methodology

This page explains how qfl is evaluated. For the numbers themselves, in one place, read [Benchmarks](BENCHMARKS.md).

qfl's claims are intentionally scoped to reproducible repository commands. The suites evaluate whether the guard detects **seeded, schema-detectable faults** in fixed inputs; they do not measure production incident rates or establish that every tool response is correct.

## Run the suite

From \`ts/\`:

\`\`\`bash
npm test          # build + format fixtures + paper corpus
npm run eval:real # real API snapshots with seeded faults
npm run eval:hf   # Hugging Face-backed recordings with seeded faults
npm run bench     # detection by fault type, overhead per call and digest size
\`\`\`

The evaluation and benchmark commands write JSON results alongside their sources:

- \`ts/eval/real-world-results.json\`
- \`ts/eval/hf-datasets-results.json\`
- \`ts/eval/benchmark-results.json\`

GitHub Actions runs the suite on Node.js 20, 22, and 24 and uploads those files as artifacts.

## 1. Format conformance

**Source:** \`ts/test/conformance.test.ts\` (runtime behaviour: \`ts/test/runtime.test.ts\`; injection safety: \`ts/test/security.test.ts\`; response shapes and JSON Schema import: \`ts/test/shapes.test.ts\`)
**Data:** \`spec/fixtures.json\`

Twenty-two golden cases pin the plain execution-digest format byte-for-byte. They cover a clean run plus row-count mismatch, unfinished pagination, duplicate IDs, missing fields, null fields, wrong types, enum violations, undeclared item fields, undeclared envelope fields, filter labels, a failed call, a guard note, field names that collide with \`Object.prototype\`, an opaque filter label, declared \`filterValues\`, opaque character counts for non-ASCII text, cursor pagination, a renamed and nested envelope, optional and nullable fields, field names from a server-written schema shown as opaque tokens, and an identifier-like filter value shown as an opaque token.

Thirteen more in \`spec/fixtures-attributed.json\` pin the attributed format. Ten of them are also checked against the paper's own \`guard_attr.py\` with \`spec/reference/compare_attributed.py\`; they match byte-for-byte apart from the rerun line qfl adds (SPEC §3.2).

The security suite ports the paper's poisoned-tool check, runs 200 rounds of random tool strings (quotes, braces, newlines, emoji) and requires that none appears in the digest, and feeds BigInt, circular, 5,000-level-deep and throwing values to make sure the guard and renderer never raise.

This suite protects output compatibility. A behavior or wording change is not complete until its expected fixture and [SPEC.md](../SPEC.md) change together.

## 2. Paper corpus

**Source:** \`ts/test/paper-corpus.test.ts\`
**Data:** \`spec/paper_corpus.json\`

The corpus contains 24 static cases from the companion research harness: 8 clean and 16 faulty, comprising 296 calls. The test requires every faulty case to produce an anomaly and every clean case to finish with \`No anomalies detected.\`

## 3. Real-world API snapshots

**Source:** \`ts/eval/real-world-eval.ts\`
**Data:** \`spec/real_world/\`

This suite replays snapshots from Open Library and PokeAPI, with three pages per selected endpoint. It then injects six controlled quiet-fault types. Each injected fault is asserted to change the response it targets.

A schema-consistent value change (\`scale\`) is deliberately expected to remain undetected. That result is a boundary demonstration, not a failure hidden from the score.

## 4. Hugging Face-backed recordings

**Source:** \`ts/eval/hf-datasets-eval.ts\`
**Data:** \`spec/hf/\`

The suite uses a committed extract of real MCP tool outputs from [ScaleAI/MCP-Atlas](https://huggingface.co/datasets/ScaleAI/MCP-Atlas), sourced from agent trajectories: 2,423 calls across 106 tools in the underlying extract. Its schema vocabulary is checked against type names declared by 642 function definitions in [BFCL v3](https://huggingface.co/datasets/gorilla-llm/Berkeley-Function-Calling-Leaderboard).

The evaluation scope is limited to outputs with homogeneous rows across calls: Airtable search records (616 rows) and list-bases results (52 rows). Other sampled APIs contain genuinely optional per-row fields, which the guard correctly flags under a strict schema and are therefore excluded from the clean baseline rather than normalized away.

## How to state results accurately

Use language such as:

> “On fixed snapshots of real tool outputs with seeded quiet faults, qfl flagged the schema-detectable cases in this repository's evaluation suite.”

Avoid claims such as:

- “qfl catches all tool failures.”
- “qfl prevents hallucinations.”
- “The results are production accuracy or incident-rate measurements.”
- “A clean digest proves the underlying data is true.”

## Limitations

- Seeded faults are controlled perturbations; the source data is real, but the faults are not observed production failures.
- Tools with a single page or no numeric field cannot exercise every fault type.
- The companion paper evaluated four small local models (3.2B–8.0B) on synthetic tasks and faults; it did not evaluate frontier models.
- Schema-compliant but semantically wrong values are outside qfl's detection model.

For the results of every suite, read [Benchmarks](BENCHMARKS.md). For the mapping between the research artifact and this package, read [Research notes](RESEARCH.md).
`,ie=`# Research provenance

qfl is the engineering artifact accompanying:

> **The Blind Script: Quiet Tool Faults in Code-Mode Agents and an Injection-Safe Execution Digest**
> Shubham Prakash · Independent Researcher · 2026

The paper source and PDF live in the [companion repository](https://github.com/shubhamcodess/codemode-quiet-faults).

## The research question

Code-writing agents often interact with tools through a script. The model sees selected print output, not every structural detail returned by a tool. A response can therefore be syntactically successful but operationally misleading: a list is empty or truncated, a page repeats, a field disappears, a value becomes \`null\`, or units change without an exception.

The paper calls these **quiet tool faults**: faults that leave the script runnable while corrupting the evidence available for an answer.

## The proposed mechanism

The paper evaluates an **execution digest**: a runtime-generated summary of response consistency derived from the tools' declared schemas and pagination metadata. The digest is appended to the agent-visible result after execution.

A naive digest can create another prompt-injection channel by copying attacker-controlled response content into model context. qfl implements the paper's **injection-safe** form: it reports schema names, counts, page numbers, and opaque hashes instead of raw tool-supplied text.

## Reported research findings

In the paper's synthetic faulty-task twins, the two capable small models gave a confident incorrect answer on 88–90% of faulty cases they had otherwise answered correctly, and flagged only 3 of 48 faulty cases without a digest. The injection-safe digest increased detection to 24 of 48 cases for both models. An attributed variant—which distinguishes agent under-reading from tool-side inconsistency—reached 32 of 48 and 36 of 48 cases. qfl implements it as \`renderDigest(stats, { format: "attributed" })\` (SPEC §3.2), with the two changes the paper's discussion asks for: it says that rerunning cannot repair a TOOL anomaly, and it can say whether state persists between scripts.

These results motivate the mechanism; they are not claims about frontier models or deployed production systems.

## Paper-to-package mapping

| Research concept | qfl implementation |
|---|---|
| Schema-derived response checks | \`DigestGuard\` in \`ts/src/guard.ts\` |
| Injection-safe rendering | \`renderDigest\` in \`ts/src/render.ts\` and \`opaque\` in \`ts/src/opaque.ts\` |
| Attributed digest (YOUR SCRIPT vs TOOL) | \`renderDigest(stats, { format: "attributed" })\` in \`ts/src/render.ts\`, checked against the paper's \`guard_attr.py\` by \`spec/reference/compare_attributed.py\` |
| Tools as the model calls them over MCP | \`guardMcpTools\` in \`ts/src/mcp.ts\` |
| Schemas the tools already publish | \`fromJsonSchema\` and \`schemasFromMcpTools\` in \`ts/src/jsonschema.ts\` |
| Declared output contract | \`ToolSchema\` in \`ts/src/schema.ts\` |
| Stable, compatible digest text | [SPEC.md](../SPEC.md) and \`spec/fixtures.json\` |
| Static fault corpus and replay evaluations | \`spec/paper_corpus.json\` and \`ts/eval/\`, with every result in [Benchmarks](BENCHMARKS.md) |

## Limits of the evidence

- The paper uses four local models in the 3.2B–8.0B range, synthetic tasks, and injected faults.
- qfl detects response inconsistency against a declaration; it does not know whether a schema-compliant value is true.
- An injection-safe digest is a defense-in-depth measure, not a replacement for safe tool design and authorization.

Read [Benchmarks](BENCHMARKS.md) for the paper's tables next to the package's own results, [Evaluation methodology](EVALS.md) for how the checks run, or see [CITATION.cff](../CITATION.cff) for citation metadata.
`,ae="# Releasing qfl\n\nEvery release of `@shubhamcodess/qfl` is a [GitHub release](https://github.com/shubhamcodess/qfl/releases) built by CI. Pushing a version tag runs [.github/workflows/release.yml](../.github/workflows/release.yml), which builds and tests the package from that tag and publishes the release with these files attached:\n\n| File | What it is |\n|---|---|\n| `qfl-X.Y.Z.tgz` | The package, exactly as `npm pack` builds it, renamed so the file name doesn't depend on the npm name. `npm install` accepts it as a file or URL. |\n| `SHA256SUMS` | The SHA-256 checksum of the tarball. |\n| `qfl-X.Y.Z.tgz.sigstore.json` | A signed [build provenance attestation](https://docs.github.com/actions/security-for-github-actions/using-artifact-attestations) (Sigstore bundle) that ties the tarball to the tag, commit and workflow run that built it. |\n\nGitHub adds the source code archives. The release notes are the version's section of [CHANGELOG.md](../CHANGELOG.md), after install and verify instructions.\n\nPublishing to npm is a separate step, started by hand after the GitHub release (see [Publishing to npm](#publishing-to-npm)), so pushing a tag only creates the GitHub release.\n\n## Each release\n\n1. Move the `Unreleased` entries in `CHANGELOG.md` under a `## [X.Y.Z] — YYYY-MM-DD` heading, and add its link at the bottom. The release fails if the changelog has no section for the version.\n2. Set `version` in `ts/package.json` and in `CITATION.cff` (with `date-released`), the supported versions table in `SECURITY.md` if the minor or major version changes, and the version in the install commands of `README.md`, `docs/GETTING_STARTED.md` and `docs/GUIDE.md`.\n3. Merge to `main` and wait for CI to pass. Then tag the merge commit with an annotated tag and push it:\n\n   ```bash\n   git switch main && git pull\n   git tag -a v1.1.0 -m \"QFL v1.1.0\"\n   git push origin v1.1.0\n   ```\n\n4. Watch the **Release** run in the Actions tab. The `build` job checks that the tag matches `ts/package.json`, installs, runs the tests, the real-world eval and the HuggingFace eval, packs the tarball and writes the checksum and notes. It has read-only access. The `release` job then signs the attestation and creates the release; it is the only job with write access.\n5. Open the release and check the notes and the three files. A tag whose name contains `-` (such as `v1.1.0-rc.1`) is marked as a pre-release.\n\nIf a run fails before the release exists, fix the cause on `main`, delete the tag (`git push origin :refs/tags/v1.1.0` and `git tag -d v1.1.0`) and tag again. Don't move a tag after its release is published; release a new patch version instead.\n\n## Verifying a release\n\nDownload the tarball and `SHA256SUMS` from the release page, then:\n\n```bash\nsha256sum -c SHA256SUMS\ngh attestation verify qfl-1.0.2.tgz --repo shubhamcodess/qfl\n```\n\n`gh attestation verify` checks that the file was built by this repository's release workflow. A tarball that fails either check did not come from a release of this repository.\n\n## Publishing to npm\n\n[.github/workflows/npm-publish.yml](../.github/workflows/npm-publish.yml) publishes to npm with an npm [provenance](https://docs.npmjs.com/generating-provenance-statements) statement. It never runs on a push or a pull request: start it from **Actions > Publish to npm > Run workflow** and pick the version tag as the ref. It refuses to run from a branch.\n\n### One-time setup (maintainer)\n\n1. **The package name.** The package is `@shubhamcodess/qfl`, under the maintainer's own npm account. npm refused the unscoped `qfl` as too similar to existing packages, and the `@qfl` scope belongs to someone else, so never publish or document either. Scoped packages are private by default; the workflow publishes with `--access public`.\n2. **Make a publish token.** Create a granular access token on npmjs.com with read and write access to packages, with two-factor authentication required for the account. The first publish creates `@shubhamcodess/qfl`, so that token has to cover all packages; afterwards, replace it with one limited to `@shubhamcodess/qfl`.\n3. **Store it in GitHub.** Add the token as the secret `NPM_TOKEN`, in the repository's secrets or in the `npm-publish` environment. The publish job runs in that environment, so adding yourself there as a required reviewer makes every publish wait for your approval.\n\nAfter the first npm release you can switch to npm trusted publishing (OIDC) for `@shubhamcodess/qfl` and delete the token. The workflow already requests `id-token: write`.\n\n### Each npm release\n\n1. Cut the GitHub release first, as above.\n2. Run **Publish to npm** from the release's tag (and approve the `npm-publish` deployment if it has reviewers). The job checks that the tag matches the package version, runs the tests and the real-world eval, shows the package contents, and publishes.\n3. Check it: `npm view @shubhamcodess/qfl@X.Y.Z` should list the version, and the package page should show \"Provenance\" with a link to the workflow run. Users can check an installed copy with `npm audit signatures`.\n\n## The website\n\n[.github/workflows/pages.yml](../.github/workflows/pages.yml) builds the site in `site/` and deploys it to GitHub Pages on every push to `main` that touches the site, the library source or the docs. The docs page renders `README.md`, `SPEC.md`, `CHANGELOG.md` and `docs/*.md` from the same commit, so a docs change redeploys the site. Pull requests run the site's tests and build without deploying.\n\n**One-time setup (maintainer):** in the repository settings, open **Pages** and set **Source** to **GitHub Actions**. Then run **Actions > Site > Run workflow** once, or push to `main`.\n\nThe site's install box shows `npm install @shubhamcodess/qfl` by default and reads the current version from the npm registry when it loads. Its GitHub option links to `releases/latest`, never to a fixed tag, so a new release needs no site change.\n";function m(){return{async:!1,breaks:!1,extensions:null,gfm:!0,hooks:null,pedantic:!1,renderer:null,silent:!1,tokenizer:null,walkTokens:null}}var h=m();function g(e){h=e}var _={exec:()=>null};function v(e,t=``){let n=typeof e==`string`?e:e.source,r={replace:(e,t)=>{let i=typeof t==`string`?t:t.source;return i=i.replace(y.caret,`$1`),n=n.replace(e,i),r},getRegex:()=>new RegExp(n,t)};return r}var oe=(()=>{try{return!0}catch{return!1}})(),y={codeRemoveIndent:/^(?: {1,4}| {0,3}\t)/gm,outputLinkReplace:/\\([\[\]])/g,indentCodeCompensation:/^(\s+)(?:```)/,beginningSpace:/^\s+/,endingHash:/#$/,startingSpaceChar:/^ /,endingSpaceChar:/ $/,nonSpaceChar:/[^ ]/,newLineCharGlobal:/\n/g,tabCharGlobal:/\t/g,multipleSpaceGlobal:/\s+/g,blankLine:/^[ \t]*$/,doubleBlankLine:/\n[ \t]*\n[ \t]*$/,blockquoteStart:/^ {0,3}>/,blockquoteSetextReplace:/\n {0,3}((?:=+|-+) *)(?=\n|$)/g,blockquoteSetextReplace2:/^ {0,3}>[ \t]?/gm,listReplaceTabs:/^\t+/,listReplaceNesting:/^ {1,4}(?=( {4})*[^ ])/g,listIsTask:/^\[[ xX]\] /,listReplaceTask:/^\[[ xX]\] +/,anyLine:/\n.*\n/,hrefBrackets:/^<(.*)>$/,tableDelimiter:/[:|]/,tableAlignChars:/^\||\| *$/g,tableRowBlankLine:/\n[ \t]*$/,tableAlignRight:/^ *-+: *$/,tableAlignCenter:/^ *:-+: *$/,tableAlignLeft:/^ *:-+ *$/,startATag:/^<a /i,endATag:/^<\/a>/i,startPreScriptTag:/^<(pre|code|kbd|script)(\s|>)/i,endPreScriptTag:/^<\/(pre|code|kbd|script)(\s|>)/i,startAngleBracket:/^</,endAngleBracket:/>$/,pedanticHrefTitle:/^([^'"]*[^\s])\s+(['"])(.*)\2/,unicodeAlphaNumeric:/[\p{L}\p{N}]/u,escapeTest:/[&<>"']/,escapeReplace:/[&<>"']/g,escapeTestNoEncode:/[<>"']|&(?!(#\d{1,7}|#[Xx][a-fA-F0-9]{1,6}|\w+);)/,escapeReplaceNoEncode:/[<>"']|&(?!(#\d{1,7}|#[Xx][a-fA-F0-9]{1,6}|\w+);)/g,unescapeTest:/&(#(?:\d+)|(?:#x[0-9A-Fa-f]+)|(?:\w+));?/gi,caret:/(^|[^\[])\^/g,percentDecode:/%25/g,findPipe:/\|/g,splitPipe:/ \|/,slashPipe:/\\\|/g,carriageReturn:/\r\n|\r/g,spaceLine:/^ +$/gm,notSpaceStart:/^\S*/,endingNewline:/\n$/,listItemRegex:e=>RegExp(`^( {0,3}${e})((?:[	 ][^\\n]*)?(?:\\n|$))`),nextBulletRegex:e=>RegExp(`^ {0,${Math.min(3,e-1)}}(?:[*+-]|\\d{1,9}[.)])((?:[ 	][^\\n]*)?(?:\\n|$))`),hrRegex:e=>RegExp(`^ {0,${Math.min(3,e-1)}}((?:- *){3,}|(?:_ *){3,}|(?:\\* *){3,})(?:\\n+|$)`),fencesBeginRegex:e=>RegExp(`^ {0,${Math.min(3,e-1)}}(?:\`\`\`|~~~)`),headingBeginRegex:e=>RegExp(`^ {0,${Math.min(3,e-1)}}#`),htmlBeginRegex:e=>RegExp(`^ {0,${Math.min(3,e-1)}}<(?:[a-z].*>|!--)`,`i`)},se=/^(?:[ \t]*(?:\n|$))+/,ce=/^((?: {4}| {0,3}\t)[^\n]+(?:\n(?:[ \t]*(?:\n|$))*)?)+/,le=/^ {0,3}(`{3,}(?=[^`\n]*(?:\n|$))|~{3,})([^\n]*)(?:\n|$)(?:|([\s\S]*?)(?:\n|$))(?: {0,3}\1[~`]* *(?=\n|$)|$)/,b=/^ {0,3}((?:-[\t ]*){3,}|(?:_[ \t]*){3,}|(?:\*[ \t]*){3,})(?:\n+|$)/,ue=/^ {0,3}(#{1,6})(?=\s|$)(.*)(?:\n+|$)/,x=/(?:[*+-]|\d{1,9}[.)])/,de=/^(?!bull |blockCode|fences|blockquote|heading|html|table)((?:.|\n(?!\s*?\n|bull |blockCode|fences|blockquote|heading|html|table))+?)\n {0,3}(=+|-+) *(?:\n+|$)/,fe=v(de).replace(/bull/g,x).replace(/blockCode/g,/(?: {4}| {0,3}\t)/).replace(/fences/g,/ {0,3}(?:`{3,}|~{3,})/).replace(/blockquote/g,/ {0,3}>/).replace(/heading/g,/ {0,3}#{1,6}/).replace(/html/g,/ {0,3}<[^\n>]+>\n/).replace(/\|table/g,``).getRegex(),pe=v(de).replace(/bull/g,x).replace(/blockCode/g,/(?: {4}| {0,3}\t)/).replace(/fences/g,/ {0,3}(?:`{3,}|~{3,})/).replace(/blockquote/g,/ {0,3}>/).replace(/heading/g,/ {0,3}#{1,6}/).replace(/html/g,/ {0,3}<[^\n>]+>\n/).replace(/table/g,/ {0,3}\|?(?:[:\- ]*\|)+[\:\- ]*\n/).getRegex(),S=/^([^\n]+(?:\n(?!hr|heading|lheading|blockquote|fences|list|html|table| +\n)[^\n]+)*)/,me=/^[^\n]+/,C=/(?!\s*\])(?:\\[\s\S]|[^\[\]\\])+/,he=v(/^ {0,3}\[(label)\]: *(?:\n[ \t]*)?([^<\s][^\s]*|<.*?>)(?:(?: +(?:\n[ \t]*)?| *\n[ \t]*)(title))? *(?:\n+|$)/).replace(`label`,C).replace(`title`,/(?:"(?:\\"?|[^"\\])*"|'[^'\n]*(?:\n[^'\n]+)*\n?'|\([^()]*\))/).getRegex(),ge=v(/^( {0,3}bull)([ \t][^\n]+?)?(?:\n|$)/).replace(/bull/g,x).getRegex(),w=`address|article|aside|base|basefont|blockquote|body|caption|center|col|colgroup|dd|details|dialog|dir|div|dl|dt|fieldset|figcaption|figure|footer|form|frame|frameset|h[1-6]|head|header|hr|html|iframe|legend|li|link|main|menu|menuitem|meta|nav|noframes|ol|optgroup|option|p|param|search|section|summary|table|tbody|td|tfoot|th|thead|title|tr|track|ul`,T=/<!--(?:-?>|[\s\S]*?(?:-->|$))/,_e=v(`^ {0,3}(?:<(script|pre|style|textarea)[\\s>][\\s\\S]*?(?:</\\1>[^\\n]*\\n+|$)|comment[^\\n]*(\\n+|$)|<\\?[\\s\\S]*?(?:\\?>\\n*|$)|<![A-Z][\\s\\S]*?(?:>\\n*|$)|<!\\[CDATA\\[[\\s\\S]*?(?:\\]\\]>\\n*|$)|</?(tag)(?: +|\\n|/?>)[\\s\\S]*?(?:(?:\\n[ 	]*)+\\n|$)|<(?!script|pre|style|textarea)([a-z][\\w-]*)(?:attribute)*? */?>(?=[ \\t]*(?:\\n|$))[\\s\\S]*?(?:(?:\\n[ 	]*)+\\n|$)|</(?!script|pre|style|textarea)[a-z][\\w-]*\\s*>(?=[ \\t]*(?:\\n|$))[\\s\\S]*?(?:(?:\\n[ 	]*)+\\n|$))`,`i`).replace(`comment`,T).replace(`tag`,w).replace(`attribute`,/ +[a-zA-Z:_][\w.:-]*(?: *= *"[^"\n]*"| *= *'[^'\n]*'| *= *[^\s"'=<>`]+)?/).getRegex(),ve=v(S).replace(`hr`,b).replace(`heading`,` {0,3}#{1,6}(?:\\s|$)`).replace(`|lheading`,``).replace(`|table`,``).replace(`blockquote`,` {0,3}>`).replace(`fences`," {0,3}(?:`{3,}(?=[^`\\n]*\\n)|~{3,})[^\\n]*\\n").replace(`list`,` {0,3}(?:[*+-]|1[.)]) `).replace(`html`,`</?(?:tag)(?: +|\\n|/?>)|<(?:script|pre|style|textarea|!--)`).replace(`tag`,w).getRegex(),E={blockquote:v(/^( {0,3}> ?(paragraph|[^\n]*)(?:\n|$))+/).replace(`paragraph`,ve).getRegex(),code:ce,def:he,fences:le,heading:ue,hr:b,html:_e,lheading:fe,list:ge,newline:se,paragraph:ve,table:_,text:me},ye=v(`^ *([^\\n ].*)\\n {0,3}((?:\\| *)?:?-+:? *(?:\\| *:?-+:? *)*(?:\\| *)?)(?:\\n((?:(?! *\\n|hr|heading|blockquote|code|fences|list|html).*(?:\\n|$))*)\\n*|$)`).replace(`hr`,b).replace(`heading`,` {0,3}#{1,6}(?:\\s|$)`).replace(`blockquote`,` {0,3}>`).replace(`code`,`(?: {4}| {0,3}	)[^\\n]`).replace(`fences`," {0,3}(?:`{3,}(?=[^`\\n]*\\n)|~{3,})[^\\n]*\\n").replace(`list`,` {0,3}(?:[*+-]|1[.)]) `).replace(`html`,`</?(?:tag)(?: +|\\n|/?>)|<(?:script|pre|style|textarea|!--)`).replace(`tag`,w).getRegex(),be={...E,lheading:pe,table:ye,paragraph:v(S).replace(`hr`,b).replace(`heading`,` {0,3}#{1,6}(?:\\s|$)`).replace(`|lheading`,``).replace(`table`,ye).replace(`blockquote`,` {0,3}>`).replace(`fences`," {0,3}(?:`{3,}(?=[^`\\n]*\\n)|~{3,})[^\\n]*\\n").replace(`list`,` {0,3}(?:[*+-]|1[.)]) `).replace(`html`,`</?(?:tag)(?: +|\\n|/?>)|<(?:script|pre|style|textarea|!--)`).replace(`tag`,w).getRegex()},xe={...E,html:v(`^ *(?:comment *(?:\\n|\\s*$)|<(tag)[\\s\\S]+?</\\1> *(?:\\n{2,}|\\s*$)|<tag(?:"[^"]*"|'[^']*'|\\s[^'"/>\\s]*)*?/?> *(?:\\n{2,}|\\s*$))`).replace(`comment`,T).replace(/tag/g,`(?!(?:a|em|strong|small|s|cite|q|dfn|abbr|data|time|code|var|samp|kbd|sub|sup|i|b|u|mark|ruby|rt|rp|bdi|bdo|span|br|wbr|ins|del|img)\\b)\\w+(?!:|[^\\w\\s@]*@)\\b`).getRegex(),def:/^ *\[([^\]]+)\]: *<?([^\s>]+)>?(?: +(["(][^\n]+[")]))? *(?:\n+|$)/,heading:/^(#{1,6})(.*)(?:\n+|$)/,fences:_,lheading:/^(.+?)\n {0,3}(=+|-+) *(?:\n+|$)/,paragraph:v(S).replace(`hr`,b).replace(`heading`,` *#{1,6} *[^
]`).replace(`lheading`,fe).replace(`|table`,``).replace(`blockquote`,` {0,3}>`).replace(`|fences`,``).replace(`|list`,``).replace(`|html`,``).replace(`|tag`,``).getRegex()},Se=/^\\([!"#$%&'()*+,\-./:;<=>?@\[\]\\^_`{|}~])/,Ce=/^(`+)([^`]|[^`][\s\S]*?[^`])\1(?!`)/,D=/^( {2,}|\\)\n(?!\s*$)/,we=/^(`+|[^`])(?:(?= {2,}\n)|[\s\S]*?(?:(?=[\\<!\[`*_]|\b_|$)|[^ ](?= {2,}\n)))/,O=/[\p{P}\p{S}]/u,k=/[\s\p{P}\p{S}]/u,Te=/[^\s\p{P}\p{S}]/u,Ee=v(/^((?![*_])punctSpace)/,`u`).replace(/punctSpace/g,k).getRegex(),De=/(?!~)[\p{P}\p{S}]/u,Oe=/(?!~)[\s\p{P}\p{S}]/u,ke=/(?:[^\s\p{P}\p{S}]|~)/u,Ae=v(/link|precode-code|html/,`g`).replace(`link`,/\[(?:[^\[\]`]|(?<a>`+)[^`]+\k<a>(?!`))*?\]\((?:\\[\s\S]|[^\\\(\)]|\((?:\\[\s\S]|[^\\\(\)])*\))*\)/).replace(`precode-`,oe?"(?<!`)()":"(^^|[^`])").replace(`code`,/(?<b>`+)[^`]+\k<b>(?!`)/).replace(`html`,/<(?! )[^<>]*?>/).getRegex(),je=/^(?:\*+(?:((?!\*)punct)|[^\s*]))|^_+(?:((?!_)punct)|([^\s_]))/,Me=v(je,`u`).replace(/punct/g,O).getRegex(),Ne=v(je,`u`).replace(/punct/g,De).getRegex(),Pe=`^[^_*]*?__[^_*]*?\\*[^_*]*?(?=__)|[^*]+(?=[^*])|(?!\\*)punct(\\*+)(?=[\\s]|$)|notPunctSpace(\\*+)(?!\\*)(?=punctSpace|$)|(?!\\*)punctSpace(\\*+)(?=notPunctSpace)|[\\s](\\*+)(?!\\*)(?=punct)|(?!\\*)punct(\\*+)(?!\\*)(?=punct)|notPunctSpace(\\*+)(?=notPunctSpace)`,Fe=v(Pe,`gu`).replace(/notPunctSpace/g,Te).replace(/punctSpace/g,k).replace(/punct/g,O).getRegex(),Ie=v(Pe,`gu`).replace(/notPunctSpace/g,ke).replace(/punctSpace/g,Oe).replace(/punct/g,De).getRegex(),Le=v(`^[^_*]*?\\*\\*[^_*]*?_[^_*]*?(?=\\*\\*)|[^_]+(?=[^_])|(?!_)punct(_+)(?=[\\s]|$)|notPunctSpace(_+)(?!_)(?=punctSpace|$)|(?!_)punctSpace(_+)(?=notPunctSpace)|[\\s](_+)(?!_)(?=punct)|(?!_)punct(_+)(?!_)(?=punct)`,`gu`).replace(/notPunctSpace/g,Te).replace(/punctSpace/g,k).replace(/punct/g,O).getRegex(),Re=v(/\\(punct)/,`gu`).replace(/punct/g,O).getRegex(),ze=v(/^<(scheme:[^\s\x00-\x1f<>]*|email)>/).replace(`scheme`,/[a-zA-Z][a-zA-Z0-9+.-]{1,31}/).replace(`email`,/[a-zA-Z0-9.!#$%&'*+/=?^_`{|}~-]+(@)[a-zA-Z0-9](?:[a-zA-Z0-9-]{0,61}[a-zA-Z0-9])?(?:\.[a-zA-Z0-9](?:[a-zA-Z0-9-]{0,61}[a-zA-Z0-9])?)+(?![-_])/).getRegex(),Be=v(T).replace(`(?:-->|$)`,`-->`).getRegex(),Ve=v(`^comment|^</[a-zA-Z][\\w:-]*\\s*>|^<[a-zA-Z][\\w-]*(?:attribute)*?\\s*/?>|^<\\?[\\s\\S]*?\\?>|^<![a-zA-Z]+\\s[\\s\\S]*?>|^<!\\[CDATA\\[[\\s\\S]*?\\]\\]>`).replace(`comment`,Be).replace(`attribute`,/\s+[a-zA-Z:_][\w.:-]*(?:\s*=\s*"[^"]*"|\s*=\s*'[^']*'|\s*=\s*[^\s"'=<>`]+)?/).getRegex(),A=/(?:\[(?:\\[\s\S]|[^\[\]\\])*\]|\\[\s\S]|`+[^`]*?`+(?!`)|[^\[\]\\`])*?/,He=v(/^!?\[(label)\]\(\s*(href)(?:(?:[ \t]*(?:\n[ \t]*)?)(title))?\s*\)/).replace(`label`,A).replace(`href`,/<(?:\\.|[^\n<>\\])+>|[^ \t\n\x00-\x1f]*/).replace(`title`,/"(?:\\"?|[^"\\])*"|'(?:\\'?|[^'\\])*'|\((?:\\\)?|[^)\\])*\)/).getRegex(),Ue=v(/^!?\[(label)\]\[(ref)\]/).replace(`label`,A).replace(`ref`,C).getRegex(),j=v(/^!?\[(ref)\](?:\[\])?/).replace(`ref`,C).getRegex(),We=v(`reflink|nolink(?!\\()`,`g`).replace(`reflink`,Ue).replace(`nolink`,j).getRegex(),M=/[hH][tT][tT][pP][sS]?|[fF][tT][pP]/,N={_backpedal:_,anyPunctuation:Re,autolink:ze,blockSkip:Ae,br:D,code:Ce,del:_,emStrongLDelim:Me,emStrongRDelimAst:Fe,emStrongRDelimUnd:Le,escape:Se,link:He,nolink:j,punctuation:Ee,reflink:Ue,reflinkSearch:We,tag:Ve,text:we,url:_},Ge={...N,link:v(/^!?\[(label)\]\((.*?)\)/).replace(`label`,A).getRegex(),reflink:v(/^!?\[(label)\]\s*\[([^\]]*)\]/).replace(`label`,A).getRegex()},P={...N,emStrongRDelimAst:Ie,emStrongLDelim:Ne,url:v(/^((?:protocol):\/\/|www\.)(?:[a-zA-Z0-9\-]+\.?)+[^\s<]*|^email/).replace(`protocol`,M).replace(`email`,/[A-Za-z0-9._+-]+(@)[a-zA-Z0-9-_]+(?:\.[a-zA-Z0-9-_]*[a-zA-Z0-9])+(?![-_])/).getRegex(),_backpedal:/(?:[^?!.,:;*_'"~()&]+|\([^)]*\)|&(?![a-zA-Z0-9]+;$)|[?!.,:;*_'"~)]+(?!$))+/,del:/^(~~?)(?=[^\s~])((?:\\[\s\S]|[^\\])*?(?:\\[\s\S]|[^\s~\\]))\1(?=[^~]|$)/,text:v(/^([`~]+|[^`~])(?:(?= {2,}\n)|(?=[a-zA-Z0-9.!#$%&'*+\/=?_`{\|}~-]+@)|[\s\S]*?(?:(?=[\\<!\[`*~_]|\b_|protocol:\/\/|www\.|$)|[^ ](?= {2,}\n)|[^a-zA-Z0-9.!#$%&'*+\/=?_`{\|}~-](?=[a-zA-Z0-9.!#$%&'*+\/=?_`{\|}~-]+@)))/).replace(`protocol`,M).getRegex()},Ke={...P,br:v(D).replace(`{2,}`,`*`).getRegex(),text:v(P.text).replace(`\\b_`,`\\b_| {2,}\\n`).replace(/\{2,\}/g,`*`).getRegex()},F={normal:E,gfm:be,pedantic:xe},I={normal:N,gfm:P,breaks:Ke,pedantic:Ge},qe={"&":`&amp;`,"<":`&lt;`,">":`&gt;`,'"':`&quot;`,"'":`&#39;`},Je=e=>qe[e];function L(e,t){if(t){if(y.escapeTest.test(e))return e.replace(y.escapeReplace,Je)}else if(y.escapeTestNoEncode.test(e))return e.replace(y.escapeReplaceNoEncode,Je);return e}function Ye(e){try{e=encodeURI(e).replace(y.percentDecode,`%`)}catch{return null}return e}function Xe(e,t){let n=e.replace(y.findPipe,(e,t,n)=>{let r=!1,i=t;for(;--i>=0&&n[i]===`\\`;)r=!r;return r?`|`:` |`}).split(y.splitPipe),r=0;if(n[0].trim()||n.shift(),n.length>0&&!n.at(-1)?.trim()&&n.pop(),t){if(n.length>t)n.splice(t);else for(;n.length<t;)n.push(``)}for(;r<n.length;r++)n[r]=n[r].trim().replace(y.slashPipe,`|`);return n}function R(e,t,n){let r=e.length;if(r===0)return``;let i=0;for(;i<r;){let a=e.charAt(r-i-1);if(a===t&&!n)i++;else if(a!==t&&n)i++;else break}return e.slice(0,r-i)}function Ze(e,t){if(e.indexOf(t[1])===-1)return-1;let n=0;for(let r=0;r<e.length;r++)if(e[r]===`\\`)r++;else if(e[r]===t[0])n++;else if(e[r]===t[1]&&(n--,n<0))return r;return n>0?-2:-1}function Qe(e,t,n,r,i){let a=t.href,o=t.title||null,s=e[1].replace(i.other.outputLinkReplace,`$1`);r.state.inLink=!0;let c={type:e[0].charAt(0)===`!`?`image`:`link`,raw:n,href:a,title:o,text:s,tokens:r.inlineTokens(s)};return r.state.inLink=!1,c}function $e(e,t,n){let r=e.match(n.other.indentCodeCompensation);if(r===null)return t;let i=r[1];return t.split(`
`).map(e=>{let t=e.match(n.other.beginningSpace);if(t===null)return e;let[r]=t;return r.length>=i.length?e.slice(i.length):e}).join(`
`)}var z=class{options;rules;lexer;constructor(e){this.options=e||h}space(e){let t=this.rules.block.newline.exec(e);if(t&&t[0].length>0)return{type:`space`,raw:t[0]}}code(e){let t=this.rules.block.code.exec(e);if(t){let e=t[0].replace(this.rules.other.codeRemoveIndent,``);return{type:`code`,raw:t[0],codeBlockStyle:`indented`,text:this.options.pedantic?e:R(e,`
`)}}}fences(e){let t=this.rules.block.fences.exec(e);if(t){let e=t[0],n=$e(e,t[3]||``,this.rules);return{type:`code`,raw:e,lang:t[2]?t[2].trim().replace(this.rules.inline.anyPunctuation,`$1`):t[2],text:n}}}heading(e){let t=this.rules.block.heading.exec(e);if(t){let e=t[2].trim();if(this.rules.other.endingHash.test(e)){let t=R(e,`#`);(this.options.pedantic||!t||this.rules.other.endingSpaceChar.test(t))&&(e=t.trim())}return{type:`heading`,raw:t[0],depth:t[1].length,text:e,tokens:this.lexer.inline(e)}}}hr(e){let t=this.rules.block.hr.exec(e);if(t)return{type:`hr`,raw:R(t[0],`
`)}}blockquote(e){let t=this.rules.block.blockquote.exec(e);if(t){let e=R(t[0],`
`).split(`
`),n=``,r=``,i=[];for(;e.length>0;){let t=!1,a=[],o=0;for(;o<e.length;o++)if(this.rules.other.blockquoteStart.test(e[o]))a.push(e[o]),t=!0;else if(!t)a.push(e[o]);else break;e=e.slice(o);let s=a.join(`
`),c=s.replace(this.rules.other.blockquoteSetextReplace,`
    $1`).replace(this.rules.other.blockquoteSetextReplace2,``);n=n?`${n}
${s}`:s,r=r?`${r}
${c}`:c;let l=this.lexer.state.top;if(this.lexer.state.top=!0,this.lexer.blockTokens(c,i,!0),this.lexer.state.top=l,e.length===0)break;let u=i.at(-1);if(u?.type===`code`)break;if(u?.type===`blockquote`){let t=u,a=t.raw+`
`+e.join(`
`),o=this.blockquote(a);i[i.length-1]=o,n=n.substring(0,n.length-t.raw.length)+o.raw,r=r.substring(0,r.length-t.text.length)+o.text;break}if(u?.type===`list`){let t=u,a=t.raw+`
`+e.join(`
`),o=this.list(a);i[i.length-1]=o,n=n.substring(0,n.length-u.raw.length)+o.raw,r=r.substring(0,r.length-t.raw.length)+o.raw,e=a.substring(i.at(-1).raw.length).split(`
`)}}return{type:`blockquote`,raw:n,tokens:i,text:r}}}list(e){let t=this.rules.block.list.exec(e);if(t){let n=t[1].trim(),r=n.length>1,i={type:`list`,raw:``,ordered:r,start:r?+n.slice(0,-1):``,loose:!1,items:[]};n=r?`\\d{1,9}\\${n.slice(-1)}`:`\\${n}`,this.options.pedantic&&(n=r?n:`[*+-]`);let a=this.rules.other.listItemRegex(n),o=!1;for(;e;){let n=!1,r=``,s=``;if(!(t=a.exec(e))||this.rules.block.hr.test(e))break;r=t[0],e=e.substring(r.length);let c=t[2].split(`
`,1)[0].replace(this.rules.other.listReplaceTabs,e=>` `.repeat(3*e.length)),l=e.split(`
`,1)[0],u=!c.trim(),d=0;if(this.options.pedantic?(d=2,s=c.trimStart()):u?d=t[1].length+1:(d=t[2].search(this.rules.other.nonSpaceChar),d=d>4?1:d,s=c.slice(d),d+=t[1].length),u&&this.rules.other.blankLine.test(l)&&(r+=l+`
`,e=e.substring(l.length+1),n=!0),!n){let t=this.rules.other.nextBulletRegex(d),n=this.rules.other.hrRegex(d),i=this.rules.other.fencesBeginRegex(d),a=this.rules.other.headingBeginRegex(d),o=this.rules.other.htmlBeginRegex(d);for(;e;){let f=e.split(`
`,1)[0],p;if(l=f,this.options.pedantic?(l=l.replace(this.rules.other.listReplaceNesting,`  `),p=l):p=l.replace(this.rules.other.tabCharGlobal,`    `),i.test(l)||a.test(l)||o.test(l)||t.test(l)||n.test(l))break;if(p.search(this.rules.other.nonSpaceChar)>=d||!l.trim())s+=`
`+p.slice(d);else{if(u||c.replace(this.rules.other.tabCharGlobal,`    `).search(this.rules.other.nonSpaceChar)>=4||i.test(c)||a.test(c)||n.test(c))break;s+=`
`+l}!u&&!l.trim()&&(u=!0),r+=f+`
`,e=e.substring(f.length+1),c=p.slice(d)}}i.loose||(o?i.loose=!0:this.rules.other.doubleBlankLine.test(r)&&(o=!0));let f=null,p;this.options.gfm&&(f=this.rules.other.listIsTask.exec(s),f&&(p=f[0]!==`[ ] `,s=s.replace(this.rules.other.listReplaceTask,``))),i.items.push({type:`list_item`,raw:r,task:!!f,checked:p,loose:!1,text:s,tokens:[]}),i.raw+=r}let s=i.items.at(-1);if(s)s.raw=s.raw.trimEnd(),s.text=s.text.trimEnd();else return;i.raw=i.raw.trimEnd();for(let e=0;e<i.items.length;e++)if(this.lexer.state.top=!1,i.items[e].tokens=this.lexer.blockTokens(i.items[e].text,[]),!i.loose){let t=i.items[e].tokens.filter(e=>e.type===`space`);i.loose=t.length>0&&t.some(e=>this.rules.other.anyLine.test(e.raw))}if(i.loose)for(let e=0;e<i.items.length;e++)i.items[e].loose=!0;return i}}html(e){let t=this.rules.block.html.exec(e);if(t)return{type:`html`,block:!0,raw:t[0],pre:t[1]===`pre`||t[1]===`script`||t[1]===`style`,text:t[0]}}def(e){let t=this.rules.block.def.exec(e);if(t){let e=t[1].toLowerCase().replace(this.rules.other.multipleSpaceGlobal,` `),n=t[2]?t[2].replace(this.rules.other.hrefBrackets,`$1`).replace(this.rules.inline.anyPunctuation,`$1`):``,r=t[3]?t[3].substring(1,t[3].length-1).replace(this.rules.inline.anyPunctuation,`$1`):t[3];return{type:`def`,tag:e,raw:t[0],href:n,title:r}}}table(e){let t=this.rules.block.table.exec(e);if(!t||!this.rules.other.tableDelimiter.test(t[2]))return;let n=Xe(t[1]),r=t[2].replace(this.rules.other.tableAlignChars,``).split(`|`),i=t[3]?.trim()?t[3].replace(this.rules.other.tableRowBlankLine,``).split(`
`):[],a={type:`table`,raw:t[0],header:[],align:[],rows:[]};if(n.length===r.length){for(let e of r)this.rules.other.tableAlignRight.test(e)?a.align.push(`right`):this.rules.other.tableAlignCenter.test(e)?a.align.push(`center`):this.rules.other.tableAlignLeft.test(e)?a.align.push(`left`):a.align.push(null);for(let e=0;e<n.length;e++)a.header.push({text:n[e],tokens:this.lexer.inline(n[e]),header:!0,align:a.align[e]});for(let e of i)a.rows.push(Xe(e,a.header.length).map((e,t)=>({text:e,tokens:this.lexer.inline(e),header:!1,align:a.align[t]})));return a}}lheading(e){let t=this.rules.block.lheading.exec(e);if(t)return{type:`heading`,raw:t[0],depth:t[2].charAt(0)===`=`?1:2,text:t[1],tokens:this.lexer.inline(t[1])}}paragraph(e){let t=this.rules.block.paragraph.exec(e);if(t){let e=t[1].charAt(t[1].length-1)===`
`?t[1].slice(0,-1):t[1];return{type:`paragraph`,raw:t[0],text:e,tokens:this.lexer.inline(e)}}}text(e){let t=this.rules.block.text.exec(e);if(t)return{type:`text`,raw:t[0],text:t[0],tokens:this.lexer.inline(t[0])}}escape(e){let t=this.rules.inline.escape.exec(e);if(t)return{type:`escape`,raw:t[0],text:t[1]}}tag(e){let t=this.rules.inline.tag.exec(e);if(t)return!this.lexer.state.inLink&&this.rules.other.startATag.test(t[0])?this.lexer.state.inLink=!0:this.lexer.state.inLink&&this.rules.other.endATag.test(t[0])&&(this.lexer.state.inLink=!1),!this.lexer.state.inRawBlock&&this.rules.other.startPreScriptTag.test(t[0])?this.lexer.state.inRawBlock=!0:this.lexer.state.inRawBlock&&this.rules.other.endPreScriptTag.test(t[0])&&(this.lexer.state.inRawBlock=!1),{type:`html`,raw:t[0],inLink:this.lexer.state.inLink,inRawBlock:this.lexer.state.inRawBlock,block:!1,text:t[0]}}link(e){let t=this.rules.inline.link.exec(e);if(t){let e=t[2].trim();if(!this.options.pedantic&&this.rules.other.startAngleBracket.test(e)){if(!this.rules.other.endAngleBracket.test(e))return;let t=R(e.slice(0,-1),`\\`);if((e.length-t.length)%2==0)return}else{let e=Ze(t[2],`()`);if(e===-2)return;if(e>-1){let n=(t[0].indexOf(`!`)===0?5:4)+t[1].length+e;t[2]=t[2].substring(0,e),t[0]=t[0].substring(0,n).trim(),t[3]=``}}let n=t[2],r=``;if(this.options.pedantic){let e=this.rules.other.pedanticHrefTitle.exec(n);e&&(n=e[1],r=e[3])}else r=t[3]?t[3].slice(1,-1):``;return n=n.trim(),this.rules.other.startAngleBracket.test(n)&&(n=this.options.pedantic&&!this.rules.other.endAngleBracket.test(e)?n.slice(1):n.slice(1,-1)),Qe(t,{href:n&&n.replace(this.rules.inline.anyPunctuation,`$1`),title:r&&r.replace(this.rules.inline.anyPunctuation,`$1`)},t[0],this.lexer,this.rules)}}reflink(e,t){let n;if((n=this.rules.inline.reflink.exec(e))||(n=this.rules.inline.nolink.exec(e))){let e=t[(n[2]||n[1]).replace(this.rules.other.multipleSpaceGlobal,` `).toLowerCase()];if(!e){let e=n[0].charAt(0);return{type:`text`,raw:e,text:e}}return Qe(n,e,n[0],this.lexer,this.rules)}}emStrong(e,t,n=``){let r=this.rules.inline.emStrongLDelim.exec(e);if(!(!r||r[3]&&n.match(this.rules.other.unicodeAlphaNumeric))&&(!(r[1]||r[2])||!n||this.rules.inline.punctuation.exec(n))){let n=[...r[0]].length-1,i,a,o=n,s=0,c=r[0][0]===`*`?this.rules.inline.emStrongRDelimAst:this.rules.inline.emStrongRDelimUnd;for(c.lastIndex=0,t=t.slice(-1*e.length+n);(r=c.exec(t))!=null;){if(i=r[1]||r[2]||r[3]||r[4]||r[5]||r[6],!i)continue;if(a=[...i].length,r[3]||r[4]){o+=a;continue}if((r[5]||r[6])&&n%3&&!((n+a)%3)){s+=a;continue}if(o-=a,o>0)continue;a=Math.min(a,a+o+s);let t=[...r[0]][0].length,c=e.slice(0,n+r.index+t+a);if(Math.min(n,a)%2){let e=c.slice(1,-1);return{type:`em`,raw:c,text:e,tokens:this.lexer.inlineTokens(e)}}let l=c.slice(2,-2);return{type:`strong`,raw:c,text:l,tokens:this.lexer.inlineTokens(l)}}}}codespan(e){let t=this.rules.inline.code.exec(e);if(t){let e=t[2].replace(this.rules.other.newLineCharGlobal,` `),n=this.rules.other.nonSpaceChar.test(e),r=this.rules.other.startingSpaceChar.test(e)&&this.rules.other.endingSpaceChar.test(e);return n&&r&&(e=e.substring(1,e.length-1)),{type:`codespan`,raw:t[0],text:e}}}br(e){let t=this.rules.inline.br.exec(e);if(t)return{type:`br`,raw:t[0]}}del(e){let t=this.rules.inline.del.exec(e);if(t)return{type:`del`,raw:t[0],text:t[2],tokens:this.lexer.inlineTokens(t[2])}}autolink(e){let t=this.rules.inline.autolink.exec(e);if(t){let e,n;return t[2]===`@`?(e=t[1],n=`mailto:`+e):(e=t[1],n=e),{type:`link`,raw:t[0],text:e,href:n,tokens:[{type:`text`,raw:e,text:e}]}}}url(e){let t;if(t=this.rules.inline.url.exec(e)){let e,n;if(t[2]===`@`)e=t[0],n=`mailto:`+e;else{let r;do r=t[0],t[0]=this.rules.inline._backpedal.exec(t[0])?.[0]??``;while(r!==t[0]);e=t[0],n=t[1]===`www.`?`http://`+t[0]:t[0]}return{type:`link`,raw:t[0],text:e,href:n,tokens:[{type:`text`,raw:e,text:e}]}}}inlineText(e){let t=this.rules.inline.text.exec(e);if(t){let e=this.lexer.state.inRawBlock;return{type:`text`,raw:t[0],text:t[0],escaped:e}}}},B=class e{tokens;options;state;tokenizer;inlineQueue;constructor(e){this.tokens=[],this.tokens.links=Object.create(null),this.options=e||h,this.options.tokenizer=this.options.tokenizer||new z,this.tokenizer=this.options.tokenizer,this.tokenizer.options=this.options,this.tokenizer.lexer=this,this.inlineQueue=[],this.state={inLink:!1,inRawBlock:!1,top:!0};let t={other:y,block:F.normal,inline:I.normal};this.options.pedantic?(t.block=F.pedantic,t.inline=I.pedantic):this.options.gfm&&(t.block=F.gfm,t.inline=this.options.breaks?I.breaks:I.gfm),this.tokenizer.rules=t}static get rules(){return{block:F,inline:I}}static lex(t,n){return new e(n).lex(t)}static lexInline(t,n){return new e(n).inlineTokens(t)}lex(e){e=e.replace(y.carriageReturn,`
`),this.blockTokens(e,this.tokens);for(let e=0;e<this.inlineQueue.length;e++){let t=this.inlineQueue[e];this.inlineTokens(t.src,t.tokens)}return this.inlineQueue=[],this.tokens}blockTokens(e,t=[],n=!1){for(this.options.pedantic&&(e=e.replace(y.tabCharGlobal,`    `).replace(y.spaceLine,``));e;){let r;if(this.options.extensions?.block?.some(n=>(r=n.call({lexer:this},e,t))?(e=e.substring(r.raw.length),t.push(r),!0):!1))continue;if(r=this.tokenizer.space(e)){e=e.substring(r.raw.length);let n=t.at(-1);r.raw.length===1&&n!==void 0?n.raw+=`
`:t.push(r);continue}if(r=this.tokenizer.code(e)){e=e.substring(r.raw.length);let n=t.at(-1);n?.type===`paragraph`||n?.type===`text`?(n.raw+=(n.raw.endsWith(`
`)?``:`
`)+r.raw,n.text+=`
`+r.text,this.inlineQueue.at(-1).src=n.text):t.push(r);continue}if((r=this.tokenizer.fences(e))||(r=this.tokenizer.heading(e))||(r=this.tokenizer.hr(e))||(r=this.tokenizer.blockquote(e))||(r=this.tokenizer.list(e))||(r=this.tokenizer.html(e))){e=e.substring(r.raw.length),t.push(r);continue}if(r=this.tokenizer.def(e)){e=e.substring(r.raw.length);let n=t.at(-1);n?.type===`paragraph`||n?.type===`text`?(n.raw+=(n.raw.endsWith(`
`)?``:`
`)+r.raw,n.text+=`
`+r.raw,this.inlineQueue.at(-1).src=n.text):this.tokens.links[r.tag]||(this.tokens.links[r.tag]={href:r.href,title:r.title},t.push(r));continue}if((r=this.tokenizer.table(e))||(r=this.tokenizer.lheading(e))){e=e.substring(r.raw.length),t.push(r);continue}let i=e;if(this.options.extensions?.startBlock){let t=1/0,n=e.slice(1),r;this.options.extensions.startBlock.forEach(e=>{r=e.call({lexer:this},n),typeof r==`number`&&r>=0&&(t=Math.min(t,r))}),t<1/0&&t>=0&&(i=e.substring(0,t+1))}if(this.state.top&&(r=this.tokenizer.paragraph(i))){let a=t.at(-1);n&&a?.type===`paragraph`?(a.raw+=(a.raw.endsWith(`
`)?``:`
`)+r.raw,a.text+=`
`+r.text,this.inlineQueue.pop(),this.inlineQueue.at(-1).src=a.text):t.push(r),n=i.length!==e.length,e=e.substring(r.raw.length)}else if(r=this.tokenizer.text(e)){e=e.substring(r.raw.length);let n=t.at(-1);n?.type===`text`?(n.raw+=(n.raw.endsWith(`
`)?``:`
`)+r.raw,n.text+=`
`+r.text,this.inlineQueue.pop(),this.inlineQueue.at(-1).src=n.text):t.push(r)}else if(e){let t=`Infinite loop on byte: `+e.charCodeAt(0);if(this.options.silent){console.error(t);break}throw Error(t)}}return this.state.top=!0,t}inline(e,t=[]){return this.inlineQueue.push({src:e,tokens:t}),t}inlineTokens(e,t=[]){let n=e,r=null;if(this.tokens.links){let e=Object.keys(this.tokens.links);if(e.length>0)for(;(r=this.tokenizer.rules.inline.reflinkSearch.exec(n))!=null;)e.includes(r[0].slice(r[0].lastIndexOf(`[`)+1,-1))&&(n=n.slice(0,r.index)+`[`+`a`.repeat(r[0].length-2)+`]`+n.slice(this.tokenizer.rules.inline.reflinkSearch.lastIndex))}for(;(r=this.tokenizer.rules.inline.anyPunctuation.exec(n))!=null;)n=n.slice(0,r.index)+`++`+n.slice(this.tokenizer.rules.inline.anyPunctuation.lastIndex);let i;for(;(r=this.tokenizer.rules.inline.blockSkip.exec(n))!=null;)i=r[2]?r[2].length:0,n=n.slice(0,r.index+i)+`[`+`a`.repeat(r[0].length-i-2)+`]`+n.slice(this.tokenizer.rules.inline.blockSkip.lastIndex);n=this.options.hooks?.emStrongMask?.call({lexer:this},n)??n;let a=!1,o=``;for(;e;){a||(o=``),a=!1;let r;if(this.options.extensions?.inline?.some(n=>(r=n.call({lexer:this},e,t))?(e=e.substring(r.raw.length),t.push(r),!0):!1))continue;if((r=this.tokenizer.escape(e))||(r=this.tokenizer.tag(e))||(r=this.tokenizer.link(e))){e=e.substring(r.raw.length),t.push(r);continue}if(r=this.tokenizer.reflink(e,this.tokens.links)){e=e.substring(r.raw.length);let n=t.at(-1);r.type===`text`&&n?.type===`text`?(n.raw+=r.raw,n.text+=r.text):t.push(r);continue}if((r=this.tokenizer.emStrong(e,n,o))||(r=this.tokenizer.codespan(e))||(r=this.tokenizer.br(e))||(r=this.tokenizer.del(e))||(r=this.tokenizer.autolink(e))||!this.state.inLink&&(r=this.tokenizer.url(e))){e=e.substring(r.raw.length),t.push(r);continue}let i=e;if(this.options.extensions?.startInline){let t=1/0,n=e.slice(1),r;this.options.extensions.startInline.forEach(e=>{r=e.call({lexer:this},n),typeof r==`number`&&r>=0&&(t=Math.min(t,r))}),t<1/0&&t>=0&&(i=e.substring(0,t+1))}if(r=this.tokenizer.inlineText(i)){e=e.substring(r.raw.length),r.raw.slice(-1)!==`_`&&(o=r.raw.slice(-1)),a=!0;let n=t.at(-1);n?.type===`text`?(n.raw+=r.raw,n.text+=r.text):t.push(r)}else if(e){let t=`Infinite loop on byte: `+e.charCodeAt(0);if(this.options.silent){console.error(t);break}throw Error(t)}}return t}},V=class{options;parser;constructor(e){this.options=e||h}space(e){return``}code({text:e,lang:t,escaped:n}){let r=(t||``).match(y.notSpaceStart)?.[0],i=e.replace(y.endingNewline,``)+`
`;return r?`<pre><code class="language-`+L(r)+`">`+(n?i:L(i,!0))+`</code></pre>
`:`<pre><code>`+(n?i:L(i,!0))+`</code></pre>
`}blockquote({tokens:e}){return`<blockquote>
${this.parser.parse(e)}</blockquote>
`}html({text:e}){return e}def(e){return``}heading({tokens:e,depth:t}){return`<h${t}>${this.parser.parseInline(e)}</h${t}>
`}hr(e){return`<hr>
`}list(e){let t=e.ordered,n=e.start,r=``;for(let t=0;t<e.items.length;t++){let n=e.items[t];r+=this.listitem(n)}let i=t?`ol`:`ul`,a=t&&n!==1?` start="`+n+`"`:``;return`<`+i+a+`>
`+r+`</`+i+`>
`}listitem(e){let t=``;if(e.task){let n=this.checkbox({checked:!!e.checked});e.loose?e.tokens[0]?.type===`paragraph`?(e.tokens[0].text=n+` `+e.tokens[0].text,e.tokens[0].tokens&&e.tokens[0].tokens.length>0&&e.tokens[0].tokens[0].type===`text`&&(e.tokens[0].tokens[0].text=n+` `+L(e.tokens[0].tokens[0].text),e.tokens[0].tokens[0].escaped=!0)):e.tokens.unshift({type:`text`,raw:n+` `,text:n+` `,escaped:!0}):t+=n+` `}return t+=this.parser.parse(e.tokens,!!e.loose),`<li>${t}</li>
`}checkbox({checked:e}){return`<input `+(e?`checked="" `:``)+`disabled="" type="checkbox">`}paragraph({tokens:e}){return`<p>${this.parser.parseInline(e)}</p>
`}table(e){let t=``,n=``;for(let t=0;t<e.header.length;t++)n+=this.tablecell(e.header[t]);t+=this.tablerow({text:n});let r=``;for(let t=0;t<e.rows.length;t++){let i=e.rows[t];n=``;for(let e=0;e<i.length;e++)n+=this.tablecell(i[e]);r+=this.tablerow({text:n})}return r&&=`<tbody>${r}</tbody>`,`<table>
<thead>
`+t+`</thead>
`+r+`</table>
`}tablerow({text:e}){return`<tr>
${e}</tr>
`}tablecell(e){let t=this.parser.parseInline(e.tokens),n=e.header?`th`:`td`;return(e.align?`<${n} align="${e.align}">`:`<${n}>`)+t+`</${n}>
`}strong({tokens:e}){return`<strong>${this.parser.parseInline(e)}</strong>`}em({tokens:e}){return`<em>${this.parser.parseInline(e)}</em>`}codespan({text:e}){return`<code>${L(e,!0)}</code>`}br(e){return`<br>`}del({tokens:e}){return`<del>${this.parser.parseInline(e)}</del>`}link({href:e,title:t,tokens:n}){let r=this.parser.parseInline(n),i=Ye(e);if(i===null)return r;e=i;let a=`<a href="`+e+`"`;return t&&(a+=` title="`+L(t)+`"`),a+=`>`+r+`</a>`,a}image({href:e,title:t,text:n,tokens:r}){r&&(n=this.parser.parseInline(r,this.parser.textRenderer));let i=Ye(e);if(i===null)return L(n);e=i;let a=`<img src="${e}" alt="${n}"`;return t&&(a+=` title="${L(t)}"`),a+=`>`,a}text(e){return`tokens`in e&&e.tokens?this.parser.parseInline(e.tokens):`escaped`in e&&e.escaped?e.text:L(e.text)}},H=class{strong({text:e}){return e}em({text:e}){return e}codespan({text:e}){return e}del({text:e}){return e}html({text:e}){return e}text({text:e}){return e}link({text:e}){return``+e}image({text:e}){return``+e}br(){return``}},U=class e{options;renderer;textRenderer;constructor(e){this.options=e||h,this.options.renderer=this.options.renderer||new V,this.renderer=this.options.renderer,this.renderer.options=this.options,this.renderer.parser=this,this.textRenderer=new H}static parse(t,n){return new e(n).parse(t)}static parseInline(t,n){return new e(n).parseInline(t)}parse(e,t=!0){let n=``;for(let r=0;r<e.length;r++){let i=e[r];if(this.options.extensions?.renderers?.[i.type]){let e=i,t=this.options.extensions.renderers[e.type].call({parser:this},e);if(t!==!1||![`space`,`hr`,`heading`,`code`,`table`,`blockquote`,`list`,`html`,`def`,`paragraph`,`text`].includes(e.type)){n+=t||``;continue}}let a=i;switch(a.type){case`space`:n+=this.renderer.space(a);continue;case`hr`:n+=this.renderer.hr(a);continue;case`heading`:n+=this.renderer.heading(a);continue;case`code`:n+=this.renderer.code(a);continue;case`table`:n+=this.renderer.table(a);continue;case`blockquote`:n+=this.renderer.blockquote(a);continue;case`list`:n+=this.renderer.list(a);continue;case`html`:n+=this.renderer.html(a);continue;case`def`:n+=this.renderer.def(a);continue;case`paragraph`:n+=this.renderer.paragraph(a);continue;case`text`:{let i=a,o=this.renderer.text(i);for(;r+1<e.length&&e[r+1].type===`text`;)i=e[++r],o+=`
`+this.renderer.text(i);n+=t?this.renderer.paragraph({type:`paragraph`,raw:o,text:o,tokens:[{type:`text`,raw:o,text:o,escaped:!0}]}):o;continue}default:{let e=`Token with "`+a.type+`" type was not found.`;if(this.options.silent)return console.error(e),``;throw Error(e)}}}return n}parseInline(e,t=this.renderer){let n=``;for(let r=0;r<e.length;r++){let i=e[r];if(this.options.extensions?.renderers?.[i.type]){let e=this.options.extensions.renderers[i.type].call({parser:this},i);if(e!==!1||![`escape`,`html`,`link`,`image`,`strong`,`em`,`codespan`,`br`,`del`,`text`].includes(i.type)){n+=e||``;continue}}let a=i;switch(a.type){case`escape`:n+=t.text(a);break;case`html`:n+=t.html(a);break;case`link`:n+=t.link(a);break;case`image`:n+=t.image(a);break;case`strong`:n+=t.strong(a);break;case`em`:n+=t.em(a);break;case`codespan`:n+=t.codespan(a);break;case`br`:n+=t.br(a);break;case`del`:n+=t.del(a);break;case`text`:n+=t.text(a);break;default:{let e=`Token with "`+a.type+`" type was not found.`;if(this.options.silent)return console.error(e),``;throw Error(e)}}}return n}},W=class{options;block;constructor(e){this.options=e||h}static passThroughHooks=new Set([`preprocess`,`postprocess`,`processAllTokens`,`emStrongMask`]);static passThroughHooksRespectAsync=new Set([`preprocess`,`postprocess`,`processAllTokens`]);preprocess(e){return e}postprocess(e){return e}processAllTokens(e){return e}emStrongMask(e){return e}provideLexer(){return this.block?B.lex:B.lexInline}provideParser(){return this.block?U.parse:U.parseInline}},et=class{defaults=m();options=this.setOptions;parse=this.parseMarkdown(!0);parseInline=this.parseMarkdown(!1);Parser=U;Renderer=V;TextRenderer=H;Lexer=B;Tokenizer=z;Hooks=W;constructor(...e){this.use(...e)}walkTokens(e,t){let n=[];for(let r of e)switch(n=n.concat(t.call(this,r)),r.type){case`table`:{let e=r;for(let r of e.header)n=n.concat(this.walkTokens(r.tokens,t));for(let r of e.rows)for(let e of r)n=n.concat(this.walkTokens(e.tokens,t));break}case`list`:{let e=r;n=n.concat(this.walkTokens(e.items,t));break}default:{let e=r;this.defaults.extensions?.childTokens?.[e.type]?this.defaults.extensions.childTokens[e.type].forEach(r=>{let i=e[r].flat(1/0);n=n.concat(this.walkTokens(i,t))}):e.tokens&&(n=n.concat(this.walkTokens(e.tokens,t)))}}return n}use(...e){let t=this.defaults.extensions||{renderers:{},childTokens:{}};return e.forEach(e=>{let n={...e};if(n.async=this.defaults.async||n.async||!1,e.extensions&&(e.extensions.forEach(e=>{if(!e.name)throw Error(`extension name required`);if(`renderer`in e){let n=t.renderers[e.name];n?t.renderers[e.name]=function(...t){let r=e.renderer.apply(this,t);return r===!1&&(r=n.apply(this,t)),r}:t.renderers[e.name]=e.renderer}if(`tokenizer`in e){if(!e.level||e.level!==`block`&&e.level!==`inline`)throw Error(`extension level must be 'block' or 'inline'`);let n=t[e.level];n?n.unshift(e.tokenizer):t[e.level]=[e.tokenizer],e.start&&(e.level===`block`?t.startBlock?t.startBlock.push(e.start):t.startBlock=[e.start]:e.level===`inline`&&(t.startInline?t.startInline.push(e.start):t.startInline=[e.start]))}`childTokens`in e&&e.childTokens&&(t.childTokens[e.name]=e.childTokens)}),n.extensions=t),e.renderer){let t=this.defaults.renderer||new V(this.defaults);for(let n in e.renderer){if(!(n in t))throw Error(`renderer '${n}' does not exist`);if([`options`,`parser`].includes(n))continue;let r=n,i=e.renderer[r],a=t[r];t[r]=(...e)=>{let n=i.apply(t,e);return n===!1&&(n=a.apply(t,e)),n||``}}n.renderer=t}if(e.tokenizer){let t=this.defaults.tokenizer||new z(this.defaults);for(let n in e.tokenizer){if(!(n in t))throw Error(`tokenizer '${n}' does not exist`);if([`options`,`rules`,`lexer`].includes(n))continue;let r=n,i=e.tokenizer[r],a=t[r];t[r]=(...e)=>{let n=i.apply(t,e);return n===!1&&(n=a.apply(t,e)),n}}n.tokenizer=t}if(e.hooks){let t=this.defaults.hooks||new W;for(let n in e.hooks){if(!(n in t))throw Error(`hook '${n}' does not exist`);if([`options`,`block`].includes(n))continue;let r=n,i=e.hooks[r],a=t[r];t[r]=W.passThroughHooks.has(n)?e=>{if(this.defaults.async&&W.passThroughHooksRespectAsync.has(n))return(async()=>{let n=await i.call(t,e);return a.call(t,n)})();let r=i.call(t,e);return a.call(t,r)}:(...e)=>{if(this.defaults.async)return(async()=>{let n=await i.apply(t,e);return n===!1&&(n=await a.apply(t,e)),n})();let n=i.apply(t,e);return n===!1&&(n=a.apply(t,e)),n}}n.hooks=t}if(e.walkTokens){let t=this.defaults.walkTokens,r=e.walkTokens;n.walkTokens=function(e){let n=[];return n.push(r.call(this,e)),t&&(n=n.concat(t.call(this,e))),n}}this.defaults={...this.defaults,...n}}),this}setOptions(e){return this.defaults={...this.defaults,...e},this}lexer(e,t){return B.lex(e,t??this.defaults)}parser(e,t){return U.parse(e,t??this.defaults)}parseMarkdown(e){return(t,n)=>{let r={...n},i={...this.defaults,...r},a=this.onError(!!i.silent,!!i.async);if(this.defaults.async===!0&&r.async===!1)return a(Error(`marked(): The async option was set to true by an extension. Remove async: false from the parse options object to return a Promise.`));if(typeof t>`u`||t===null)return a(Error(`marked(): input parameter is undefined or null`));if(typeof t!=`string`)return a(Error(`marked(): input parameter is of type `+Object.prototype.toString.call(t)+`, string expected`));if(i.hooks&&(i.hooks.options=i,i.hooks.block=e),i.async)return(async()=>{let n=i.hooks?await i.hooks.preprocess(t):t,r=await(i.hooks?await i.hooks.provideLexer():e?B.lex:B.lexInline)(n,i),a=i.hooks?await i.hooks.processAllTokens(r):r;i.walkTokens&&await Promise.all(this.walkTokens(a,i.walkTokens));let o=await(i.hooks?await i.hooks.provideParser():e?U.parse:U.parseInline)(a,i);return i.hooks?await i.hooks.postprocess(o):o})().catch(a);try{i.hooks&&(t=i.hooks.preprocess(t));let n=(i.hooks?i.hooks.provideLexer():e?B.lex:B.lexInline)(t,i);i.hooks&&(n=i.hooks.processAllTokens(n)),i.walkTokens&&this.walkTokens(n,i.walkTokens);let r=(i.hooks?i.hooks.provideParser():e?U.parse:U.parseInline)(n,i);return i.hooks&&(r=i.hooks.postprocess(r)),r}catch(e){return a(e)}}}onError(e,t){return n=>{if(n.message+=`
Please report this to https://github.com/markedjs/marked.`,e){let e=`<p>An error occurred:</p><pre>`+L(n.message+``,!0)+`</pre>`;return t?Promise.resolve(e):e}if(t)return Promise.reject(n);throw n}}},G=new et;function K(e,t){return G.parse(e,t)}K.options=K.setOptions=function(e){return G.setOptions(e),K.defaults=G.defaults,g(K.defaults),K},K.getDefaults=m,K.defaults=h,K.use=function(...e){return G.use(...e),K.defaults=G.defaults,g(K.defaults),K},K.walkTokens=function(e,t){return G.walkTokens(e,t)},K.parseInline=G.parseInline,K.Parser=U,K.parser=U.parse,K.Renderer=V,K.TextRenderer=H,K.Lexer=B,K.lexer=B.lex,K.Tokenizer=z,K.Hooks=W,K.parse=K,K.options,K.setOptions,K.use,K.walkTokens,K.parseInline,U.parse,B.lex;var tt=`https://github.com/shubhamcodess/qfl`,q=[{slug:`overview`,title:`Overview`,group:`Start here`,path:`README.md`},{slug:`getting-started`,title:`Getting started`,group:`Start here`,path:`docs/GETTING_STARTED.md`},{slug:`guide`,title:`Library guide`,group:`Guides`,path:`docs/GUIDE.md`},{slug:`integration`,title:`Integration`,group:`Guides`,path:`docs/INTEGRATION.md`},{slug:`spec`,title:`Digest specification`,group:`Reference`,path:`SPEC.md`},{slug:`architecture`,title:`Architecture`,group:`Reference`,path:`docs/ARCHITECTURE.md`},{slug:`benchmarks`,title:`Benchmarks`,group:`Evidence`,path:`docs/BENCHMARKS.md`},{slug:`evals`,title:`Evals`,group:`Evidence`,path:`docs/EVALS.md`},{slug:`research`,title:`Research`,group:`Evidence`,path:`docs/RESEARCH.md`},{slug:`releasing`,title:`Releasing`,group:`Project`,path:`docs/RELEASING.md`},{slug:`changelog`,title:`Changelog`,group:`Project`,path:`CHANGELOG.md`}];function J(e){return e.replace(/!\[([^\]]*)\]\([^)]*\)/g,`$1`).replace(/\[([^\]]*)\]\([^)]*\)/g,`$1`).replace(/<[^>\n]+>/g,e=>/^<\/?[a-z][\w-]*(\s[^>]*)?>$/i.test(e)?``:e).replace(/`([^`]*)`/g,`$1`).replace(/\*\*|__|\*/g,``).trim()}function nt(e){return J(e).toLowerCase().replace(/[^\p{L}\p{N}\s_-]/gu,``).replace(/\s/g,`-`)}function rt(){let e=new Map;return t=>{let n=nt(t)||`section`,r=e.get(n)??0;return e.set(n,r+1),r===0?n:`${n}-${r}`}}function it(e,t){let n=e.split(`/`).slice(0,-1);for(let e of t.split(`/`))e!==``&&e!==`.`&&(e===`..`?n.pop():n.push(e));return n.join(`/`)}function Y(e,t){return t?`#/${e}/${t}`:`#/${e}`}function at(e,t){let n=e.trim();if(/^[a-z][a-z0-9+.-]*:/i.test(n))return/^https?:/i.test(n)?{href:n,external:!0}:/^mailto:/i.test(n)?{href:n,external:!1}:{href:`#`,external:!1};if(n.startsWith(`#`))return{href:Y(t.slug,n.slice(1)),external:!1};let[r,i]=n.split(`#`,2),a=it(t.path,r),o=q.find(e=>e.path===a);return o?{href:Y(o.slug,i),external:!1}:{href:`${tt}/blob/main/${a}${i?`#${i}`:``}`,external:!0}}var X=e=>i(e).replace(/"/g,`&quot;`),ot=/^(js|javascript|mjs|ts|typescript|tsx|py|python)$/i;function st(e,t){let n=[],r=rt(),o=new et({gfm:!0});o.use({renderer:{heading(t){let i=r(t.text),a=this.parser.parseInline(t.tokens);n.push({depth:t.depth,text:J(t.text),id:i});let o=t.depth>1?`<a class="hd-anchor" href="${X(Y(e.slug,i))}" aria-label="Link to this section">#</a>`:``;return`<h${t.depth} id="${X(i)}">${a}${o}</h${t.depth}>\n`},link(t){let n=this.parser.parseInline(t.tokens),r=at(t.href,e),i=r.external?` target="_blank" rel="noopener noreferrer"`:``;return`<a href="${X(r.href)}"${i}>${n}</a>`},image(e){return i(e.text)},html(e){return e.block?``:/^<br\s*\/?>$/i.test(e.text.trim())?`<br>`:i(e.text)},blockquote(e){let t=this.parser.parse(e.tokens),n=/^<p>\[!(NOTE|TIP|IMPORTANT|WARNING|CAUTION)\]\s*/.exec(t);if(!n)return`<blockquote>\n${t}</blockquote>\n`;let r=n[1].toLowerCase();return`<div class="callout callout-${r}"><p class="callout-title">${r[0].toUpperCase()+r.slice(1)}</p>\n<p>${t.slice(n[0].length)}</div>\n`},code(e){let t=(e.lang??``).split(/\s/)[0],n=ot.test(t)?a(e.text):i(e.text);return`<div class="doc-code"><div class="doc-code-bar"><span>${i(t||`text`)}</span><button class="doc-copy" type="button">Copy</button></div><pre><code>${n}</code></pre></div>\n`}}});let s=o.parse(t,{async:!1});return{html:(n.some(e=>e.depth===1)?s:`<h1 class="doc-title">${i(e.title)}</h1>\n${s}`).replace(/<table>/g,`<div class="doc-table"><table>`).replace(/<\/table>/g,`</table></div>`),headings:n}}function ct(e){let t=[];for(let n of q){let r=e[n.slug];if(r==null)continue;let i=rt(),a={slug:n.slug,docTitle:n.title,id:``,heading:n.title,text:``},o=[],s=()=>{a.text=o.join(` `).replace(/<[^>]+>/g,` `).replace(/!?\[([^\]]*)\]\([^)]*\)/g,`$1`).replace(/[`*|>#]/g,` `).replace(/-{3,}/g,` `).replace(/\s+/g,` `).trim(),(a.text||a.id)&&t.push(a),o.length=0},c=``;for(let e of r.split(`
`)){let t=e.match(/^\s*(```|~~~)/);if(t){c=c?e.trim().startsWith(c)?``:c:t[1],o.push(e.replace(/```|~~~\w*/g,``));continue}let r=!c&&e.match(/^(#{1,6})\s+(.+?)\s*#*\s*$/);if(r){s();let e=i(r[2]);a={slug:n.slug,docTitle:n.title,id:r[1].length===1?``:e,heading:r[1].length===1?n.title:J(r[2]),text:``}}else o.push(e)}s()}return t}function lt(e,t,n=12){let r=t.toLowerCase().split(/\s+/).filter(e=>e.length>0);if(!r.length)return[];let i=[];for(let t of e){let e=t.heading.toLowerCase(),n=t.text.toLowerCase();if(!r.every(t=>e.includes(t)||n.includes(t)))continue;let a=0;for(let i of r)e.includes(i)&&(a+=e.split(/[^\p{L}\p{N}]+/u).includes(i)?12:8),t.docTitle.toLowerCase().includes(i)&&(a+=2),a+=Math.min(n.split(i).length-1,6);i.push({section:t,score:a,snippet:ut(t.text,r)})}return i.sort((e,t)=>t.score-e.score).slice(0,n)}function ut(e,t){let n=e.toLowerCase(),r=Math.min(...t.map(e=>{let t=n.indexOf(e);return t<0?1/0:t}));if(!Number.isFinite(r))return e.slice(0,140)+(e.length>140?`…`:``);let i=Math.max(0,r-50);i>0&&(i=e.indexOf(` `,i)+1||i);let a=Math.min(e.length,r+110);return a<e.length&&(a=e.lastIndexOf(` `,a)>r?e.lastIndexOf(` `,a):a),(i>0?`…`:``)+e.slice(i,a)+(a<e.length?`…`:``)}function dt(e,t){let n=t.toLowerCase().split(/\s+/).filter(Boolean).map(e=>e.replace(/[.*+?^${}()|[\]\\]/g,`\\$&`));if(!n.length)return i(e);let r=new RegExp(n.join(`|`),`gi`),a=``,o=0;for(let t of e.matchAll(r))t[0]&&(a+=i(e.slice(o,t.index))+`<mark>${i(t[0])}</mark>`,o=(t.index??0)+t[0].length);return a+i(e.slice(o))}var ft={overview:l,"getting-started":f,guide:p,integration:ee,spec:u,architecture:te,benchmarks:ne,evals:re,research:ie,releasing:ae,changelog:d},pt=ct(ft),mt=new Map,ht=e=>{let t=mt.get(e.slug);return t||(t=st(e,ft[e.slug]),mt.set(e.slug,t)),t},gt=null,Z=null;function _t(){let e=location.hash.match(/^#\/([^/]+)(?:\/(.+))?$/);return{doc:e&&q.find(t=>t.slug===e[1])||q[0],anchor:e?.[2]?decodeURIComponent(e[2]):``}}function vt(){let e=[...new Set(q.map(e=>e.group))];r(`#dn`).replaceChildren(...e.map(e=>c(`div`,{class:`dn-group`},c(`p`,{class:`dn-h`},e),c(`ul`,{},...q.filter(t=>t.group===e).map(e=>c(`li`,{class:`dn-doc`,"data-slug":e.slug},c(`a`,{href:Y(e.slug)},e.title),c(`ul`,{class:`dn-toc`})))))))}function yt(e,n){for(let r of t(`#dn .dn-doc`)){let t=r.dataset.slug===e.slug;r.classList.toggle(`on`,t);let i=r.querySelector(`a`);t?i.setAttribute(`aria-current`,`page`):i.removeAttribute(`aria-current`),r.querySelector(`.dn-toc`).replaceChildren(...t?n.headings.filter(e=>e.depth===2).map(t=>c(`li`,{},c(`a`,{href:Y(e.slug,t.id),"data-id":t.id},t.text))):[])}r(`#st-doc`).textContent=e.title}function bt(){Z?.disconnect();let e=t(`#dn .dn-doc.on .dn-toc a`);if(!e.length)return;let n=t=>e.forEach(e=>e.classList.toggle(`on`,e.dataset.id===t));Z=new IntersectionObserver(e=>{for(let t of e)t.isIntersecting&&n(t.target.id)},{rootMargin:`-15% 0px -75% 0px`}),t(`#doc-body h2`).forEach(e=>Z.observe(e))}function Q(){let{doc:e,anchor:t}=_t(),n=ht(e);if(gt!==e){gt=e,r(`#doc-body`).innerHTML=n.html,r(`#doc-crumbs`).replaceChildren(c(`a`,{href:Y(q[0].slug)},`Docs`),c(`span`,{"aria-hidden":`true`},` / `),e.group),r(`#doc`).dataset.running=e.path;let t=q.indexOf(e),i=q[t-1],a=q[t+1];r(`#doc-pager`).replaceChildren(i?c(`a`,{class:`pg-prev`,href:Y(i.slug)},c(`span`,{},`Previous`),i.title):c(`span`),a?c(`a`,{class:`pg-next`,href:Y(a.slug)},c(`span`,{},`Next`),a.title):c(`span`)),r(`#doc-edit`).href=`${tt}/blob/main/${e.path}`,document.title=`${e.title} · qfl docs`,yt(e,n),bt()}Tt(!1);let i=t?document.getElementById(t):null;i?i.scrollIntoView():scrollTo({top:0,behavior:`instant`})}var $=-1;function xt(){let e=r(`#ds-q`).value.trim(),t=r(`#ds-results`),n=r(`#docs-side`);if($=-1,!e){t.hidden=!0,n.classList.remove(`searching`),r(`#ds-count`).textContent=``;return}let i=lt(pt,e);n.classList.add(`searching`),t.hidden=!1,r(`#ds-count`).textContent=i.length?`${i.length} results`:`No results`,t.replaceChildren(...i.length?i.map(t=>{let n=t.section,r=c(`a`,{href:Y(n.slug,n.id||void 0),class:`dr`},c(`span`,{class:`dr-doc`},n.docTitle),c(`span`,{class:`dr-head`,html:dt(n.heading,e)}),c(`span`,{class:`dr-snip`,html:dt(t.snippet,e)}));return c(`li`,{},r)}):[c(`li`,{class:`dr-none`},`Nothing in the docs matches “${e}”.`)])}function St(e){let n=t(`#ds-results a.dr`);n.length&&($=($+e+n.length)%n.length,n.forEach((e,t)=>e.classList.toggle(`active`,t===$)),n[$].scrollIntoView({block:`nearest`}))}function Ct(){r(`#ds-q`).value=``,xt()}function wt(){let e=r(`#ds-q`);e.addEventListener(`input`,xt),e.addEventListener(`keydown`,n=>{if(n.key===`ArrowDown`)n.preventDefault(),St(1);else if(n.key===`ArrowUp`)n.preventDefault(),St(-1);else if(n.key===`Enter`){let e=t(`#ds-results a.dr`)[Math.max($,0)];e&&(n.preventDefault(),e.click())}else n.key===`Escape`&&(Ct(),e.blur())}),r(`#ds-results`).addEventListener(`click`,e=>{e.target.closest(`a`)&&setTimeout(Ct,0)}),addEventListener(`keydown`,t=>{!t.target.closest(`input, textarea, [contenteditable='true']`)&&(t.key===`/`||(t.metaKey||t.ctrlKey)&&t.key.toLowerCase()===`k`)&&(t.preventDefault(),e.focus(),e.select())})}function Tt(e){r(`#docs-side`).classList.toggle(`open`,e),r(`#side-toggle`).setAttribute(`aria-expanded`,String(e))}function Et(){s(),o();let t=r(`#lab-link`);t.textContent=e.name,t.href=e.href,r(`#footer-year`).textContent=`© ${new Date().getFullYear()}`;let i=r(`#nav`),a=()=>i.classList.toggle(`scrolled`,scrollY>8);addEventListener(`scroll`,a,{passive:!0}),a();let c=r(`#menu-btn`),l=r(`#menu`),u=e=>{l.hidden=!e,c.setAttribute(`aria-expanded`,String(e)),c.setAttribute(`aria-label`,e?`Close the site menu`:`Open the site menu`)};c.addEventListener(`click`,()=>u(l.hidden===!0)),addEventListener(`keydown`,e=>{e.key===`Escape`&&!l.hidden&&(u(!1),c.focus())}),r(`#side-toggle`).addEventListener(`click`,()=>Tt(!r(`#docs-side`).classList.contains(`open`))),r(`#to-top`).addEventListener(`click`,()=>scrollTo({top:0,behavior:`smooth`})),r(`#doc-body`).addEventListener(`click`,async e=>{let t=e.target.closest(`.doc-copy`);if(!t)return;let r=t.closest(`.doc-code`)?.querySelector(`code`)?.textContent??``;try{await navigator.clipboard.writeText(r),t.textContent=`Copied`,setTimeout(()=>{t.textContent=`Copy`},1400)}catch{n(`Your browser blocked the clipboard. Select the code to copy it.`)}})}Et(),vt(),wt(),addEventListener(`hashchange`,Q),Q();