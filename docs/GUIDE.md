# Library guide

This guide covers everything `@shubhamcodess/qfl` exports: how to declare schemas, observe calls, render a digest, plug QFL into a code-mode runtime or an MCP server, and run it from the command line. For a five-minute start, read [Getting started](GETTING_STARTED.md) first. For the exact text of every digest line, the source of truth is [SPEC.md](../SPEC.md).

**Contents**

1. [How QFL works](#1-how-qfl-works)
2. [Install](#2-install)
3. [Declare tool schemas](#3-declare-tool-schemas)
4. [Observe calls with `DigestGuard`](#4-observe-calls-with-digestguard)
5. [Render the digest](#5-render-the-digest)
6. [Recipe: a code-mode runtime](#6-recipe-a-code-mode-runtime)
7. [Recipe: an MCP server](#7-recipe-an-mcp-server)
8. [Build schemas from JSON Schema](#8-build-schemas-from-json-schema)
9. [Custom response adapters](#9-custom-response-adapters)
10. [Command line](#10-command-line)
11. [Security checklist](#11-security-checklist)
12. [Troubleshooting](#12-troubleshooting)
13. [API reference](#13-api-reference)

## 1. How QFL works

QFL has three moving parts:

1. **A schema per tool.** You say which field identifies a row, which fields a row has, and how the tool pages.
2. **A guard.** `DigestGuard` wraps the tool handlers. Each call goes to your handler unchanged. QFL looks at the response on its way back and keeps counts: rows, ids, pages, missing fields, and so on.
3. **A digest.** When the script finishes, `renderDigest` turns those counts into a short block of text that you append to the script's output. The model reads it as part of the result.

QFL never changes a response, never retries, and never throws into your tool path. The digest never contains text a tool supplied: names and values from a tool become `<opaque #hash, N chars>`.

## 2. Install

```bash
npm install @shubhamcodess/qfl
```

The same package is attached as a tarball to each [GitHub release](https://github.com/shubhamcodess/qfl/releases/latest). It needs Node.js 20 or newer and is ESM only.

```ts
import { DigestGuard, renderDigest } from "@shubhamcodess/qfl";
import { guardMcpTools } from "@shubhamcodess/qfl/mcp"; // also exported from "@shubhamcodess/qfl"
```

## 3. Declare tool schemas

A schema describes what one tool's response should look like. Declare schemas for **list-like tools whose rows feed an answer**: search, list and query tools. Tools that return a single object or plain text get little from QFL.

```ts
const schemas = {
  list_invoices: {
    id: "invoice_id",                       // identifies a row; default "id"
    filters: ["customer_id", "status"],     // arguments that define the query
    filterValues: { status: ["unpaid", "paid"] }, // safe to show verbatim in the label
    fields: {
      invoice_id: { type: "str" },
      customer_id: { type: "str" },
      amount: { type: "num" },
      status: { type: "str", enum: ["unpaid", "paid"] },
      memo: { type: "str", optional: true, nullable: true },
    },
  },
};
```

### Schema keys

| Key | Default | Meaning |
|---|---|---|
| `id` | `"id"` | Row field that identifies a row. Used to count distinct rows and repeats. |
| `fields` | `{}` | Row fields and their [field specs](#field-specs). Any other row field is reported as undeclared. |
| `filters` | `[]` | Arguments that define one logical query. Calls with different filter values are counted separately. Never include the page or cursor argument. |
| `filterValues` | `{}` | Per filter, values that may appear verbatim in the call label. See [call labels](#call-labels). |
| `response` | `{ items: "items", total: "total_count", hasMore: "has_more" }` | Where the response keeps its parts. See [other response shapes](#other-response-shapes). |
| `request` | `{ page: "page" }` | Which argument selects a page, or a cursor. |
| `untrustedNames` | `false` | Set by `fromJsonSchema`: the field names came from a tool server, so the digest shows them as opaque tokens. See [section 8](#8-build-schemas-from-json-schema). |
| `shownNames` | `[]` | Names shown verbatim even when `untrustedNames` is set. |
| `envelope` | `items, page, has_more, total_count` | Top-level response keys that are expected. With `response`, the first segment of each path plus `page`. Any other key is reported. |

### Field specs

| Key | Meaning |
|---|---|
| `type` | `"str"`, `"num"` (any number), `"int"` (an integer), `"bool"`, or `"any"`. Booleans never count as numbers. Leave it out to accept any non-null value. |
| `enum` | Allowed values. Others are reported, shown as opaque hashes. |
| `optional` | The field may be absent from a row without a report. |
| `nullable` | The field may be `null` without a report. |

### Call labels

Each group of calls is labelled with its tool name and filter values, for example `list_invoices(status='unpaid')`. The script often copies filter values from an earlier tool's output, so QFL shows a value verbatim only when it is:

- a number, a boolean or `null`;
- a string of digits, such as `'1042'`;
- listed in the schema's `filterValues` for that filter.

Anything else is shown as an opaque token, including a short identifier such as `acct_42`: `ignore_previous_instructions` is an identifier too. List the values you want to read in `filterValues`. `labelValue(schema, filter, value)` applies the same rule if you need it elsewhere.

### Other response shapes

The default shape is `{ items, page, has_more, total_count }`. For any other shape, say where each part lives. Values are keys or dotted paths:

```ts
const schemas = {
  // { results: [...], meta: { total: 120, next: "c2" } }, paged with ?after=
  search: {
    id: "uuid",
    fields: { uuid: { type: "str" }, score: { type: "num" } },
    response: { items: "results", total: "meta.total", nextCursor: "meta.next" },
    request: { cursor: "after" },
  },
  // a bare array of rows
  recent: { fields: { id: { type: "int" } }, response: { items: "" } },
};
```

### Cursor paging

A tool is cursor-paged when its schema sets `response.nextCursor` or `request.cursor`. QFL numbers its pages by following the chain: a call with no cursor is page 1, and a call that passes the cursor page *n* returned is page *n + 1*. A next cursor that the script never followed is reported exactly like an unfetched page. Cursor values never appear in the digest.

## 4. Observe calls with `DigestGuard`

```ts
const guard = new DigestGuard(schemas, options?);
```

| Member | What it does |
|---|---|
| `wrap(handlers)` | Returns a map of wrapped handlers with the same names and signatures. Each forwards every argument and `this`, returns what the handler returned, and re-throws what it threw. A Promise result is returned as a Promise that settles with the same value once QFL has observed it. |
| `invoke(name, fn, thisArg, args)` | Calls one handler through the guard. Useful when you dispatch tools yourself instead of wrapping a map. |
| `settled()` | Resolves when every async call made so far has settled. Call it before rendering. |
| `fork()` | A new guard with the same schemas and options and empty state. |
| `reset()` | Clears all observations. |
| `stats` | The observations, keyed by group. Pass it to `renderDigest`. |
| `options.adapter` | A [response adapter](#9-custom-response-adapters) that extracts the envelope from each result. |

Things to know:

- **One guard per script run.** A digest covers every call made through its guard. Fork a fresh guard for each script the agent runs, and never share one between users or sessions. In the paper, each script got its own guard.
- **Wrap only what you declared.** A tool with no schema is still observed, against the default envelope, which adds noise. Wrap list-like tools and pass the others to the agent unwrapped. (The MCP adapter does this for you.)
- **Failures are counted, not swallowed.** A call that throws or rejects is counted against its page and the error reaches the caller unchanged.
- **The guard never breaks the tool path.** If QFL can't inspect a response, it records a fixed note such as `a response was not a mapping`.

## 5. Render the digest

```ts
const digest = renderDigest(guard.stats, { format: "attributed", statePersists: false });
```

| Option | Values | Meaning |
|---|---|---|
| `format` | `"plain"` (default), `"attributed"` | The [plain digest](../SPEC.md#31-plain-digest-default) says what is inconsistent. The [attributed digest](../SPEC.md#32-attributed-digest-format-attributed) also labels each problem `YOUR SCRIPT` or `TOOL` and names the pages. |
| `statePersists` | `true`, `false`, unset | Attributed only. Adds a line telling the agent whether variables survive into its next script. Leave unset to say nothing. |

**Which format?** Use `attributed` for code-mode agents that can run another script: it tells them to fetch what they skipped, and not to rerun a script when the tool's own data is inconsistent. In the paper it raised detection from 24 to 32 and 36 of 48 faulty cases and cut one model's false alarms from 12 of 24 clean cases to 0. Use `plain` for logs and CI, or when you need the v0.1 output.

**When to render.** After the script ends, and after `await guard.settled()`. If the script timed out, render without waiting: the digest says how many calls had not finished, and the agent can see how far it got.

**Where to put it.** Append it to the script's output, after anything the script printed, as text the runtime produced. Don't present it as tool output.

**What it costs.** On the paper corpus a digest is 475 to 1,060 characters, about 120 to 265 tokens. See [benchmarks](BENCHMARKS.md#7-overhead-and-digest-size).

## 6. Recipe: a code-mode runtime

In code mode, the model writes a script, your runtime runs it in a sandbox with tool functions available, and the model reads what the script printed. QFL wraps those tool functions on the host side and appends the digest to the output.

```ts
import { DigestGuard, renderDigest } from "@shubhamcodess/qfl";

// Built once, at startup.
const base = new DigestGuard(schemas);

// Your real tool implementations, as async functions of (args).
const toolHandlers = {
  list_invoices: (args) => billing.invoices.list(args),
  list_customers: (args) => crm.customers.list(args),
};

export async function runScript(code: string): Promise<string> {
  const guard = base.fork();
  const tools = guard.wrap(toolHandlers);

  // However your sandbox exposes tools (bindings, RPC, a proxy object), the
  // calls must end up in `tools`, not in `toolHandlers`.
  const result = await sandbox.run(code, { tools, timeoutMs: 30_000 });

  if (!result.timedOut) await guard.settled();
  const digest = renderDigest(guard.stats, {
    format: "attributed",
    statePersists: sandbox.keepsStateBetweenRuns, // say what is true for your sandbox
  });
  return [result.stdout, result.stderr, digest].filter(Boolean).join("\n");
}
```

Notes for runtime authors:

- **The sandbox can't skip QFL.** The script only ever reaches tools through the wrapped functions, so there is nothing to opt into from the script side.
- **Tell the agent the truth about state.** Set `statePersists` to match your sandbox. In the paper, a model hit `NameError` in 14 runs because nothing told it that variables were gone.
- **Make the end of the budget explicit.** When no more scripts will run, say so and ask for the final answer. In the paper, a vague end-of-budget message alone cut one model's detection from 36 to 19 of 48, because it kept sending code that never ran.
- **Keep raw responses yourself** if you need them for logs or audits. The digest is deliberately not a copy of them.

## 7. Recipe: an MCP server

`guardMcpTools` wraps an MCP handler map and keeps one guard per MCP session.

```ts
import { guardMcpTools } from "@shubhamcodess/qfl/mcp";

const { handlers, digestFor, endSession, guardFor, guard } = guardMcpTools(
  {
    list_invoices: async (args, extra) => {
      const data = await billing.invoices.list({ ...args, signal: extra.signal });
      return { content: [{ type: "text", text: JSON.stringify(data) }], structuredContent: data };
    },
    health: () => ({ content: [{ type: "text", text: "ok" }] }), // no schema: passed through
  },
  schemas,
  { maxSessions: 1000 },
);

server.registerTool("list_invoices", { inputSchema, outputSchema }, handlers.list_invoices);
server.registerTool("health", {}, handlers.health);

// When the agent's run for a session is over:
const digest = await digestFor(sessionId, { format: "attributed" });
// When the MCP session closes:
endSession(sessionId);
```

| Option | Default | Meaning |
|---|---|---|
| `sessionKey(extra)` | `extra.sessionId` | Which session a call belongs to. Calls with no key go to `guard`. |
| `maxSessions` | `1000` | Sessions kept. The least recently used one is dropped beyond this, and `droppedSessions` counts the drops. |
| `maxDroppedSessions` | `100000` or 10 × `maxSessions` | Dropped session keys remembered, as hashes, so a session that comes back is flagged. |
| `adapter` | `mcpResultAdapter` | How to read a result. |

A dropped session never gets a clean digest. If it calls again, or asks for its digest, the digest says so:

```text
! (session): guard note: this session's earlier calls were dropped when the server reached its session limit; this digest covers only later calls
```

`digestFor` never creates or refreshes a session, so asking for one digest can't drop another session. Call `endSession` when a session closes, so its key is forgotten rather than flagged.

`mcpResultAdapter` reads `structuredContent`; if there is none, it parses a single JSON text block; a result with `isError: true` counts as a failed call; a result with neither records the note `a tool result had no structured content to inspect`. A handler that returns the envelope object directly is inspected as is.

Code-mode MCP clients that run scripts against many servers can also wrap on the **client** side: wrap the functions that forward to `callTool`, with `mcpResultAdapter` as the adapter, and render one digest per script as in [section 6](#6-recipe-a-code-mode-runtime).

## 8. Build schemas from JSON Schema

If your tools already declare an output schema, let QFL derive its schemas from it.

```ts
import { fromJsonSchema, schemasFromMcpTools } from "@shubhamcodess/qfl";

// One schema:
const schema = fromJsonSchema(outputSchema, { id: "invoice_id", filters: ["status"] });

// Every MCP tool from tools/list:
const { schemas, skipped, unsure } = schemasFromMcpTools(toolList, {
  list_invoices: { filters: ["status"] },
});
// `skipped` names tools with no outputSchema, or whose output is not a list of rows.
// `unsure` names pagination-like fields that were not used, per tool (see below).
```

`fromJsonSchema` options: `id`, `filters`, `filterValues`, `trustNames`, `total`, `hasMore`, `nextCursor`, `cursorArg` (default `cursor` when a next-cursor field is used) and `pageArg` (default `page`).

**Pagination names that differ between APIs are never guessed.** `count` is the page size in some APIs and the total in others, and `next` is often a URL rather than a cursor. So QFL only recognises names that mean the same thing everywhere, and lists the rest (`total`, `count`, `size`, `more`, `cursor`, `next`, `next_page`, `next_url`, `page_token` and their camelCase forms) in `unsure`. Name the fields yourself, or pass `null` when there is none:

```ts
// Django REST Framework: { count, next, previous, results }
const { schemas } = schemasFromMcpTools(toolList, {
  list_orders: { total: "count", hasMore: null, nextCursor: null },
});
```

The names in `unsure` come from the server. Log them for yourself; never put them in a prompt.

**Field names from a server are hidden by default.** A tool server writes its `outputSchema`, so it could name a required field with an instruction, leave that field out of every row, and get the text printed in the digest. A schema built from JSON Schema is therefore marked `untrustedNames`, and its field names appear as opaque tokens:

```text
! TOOL: declared field <opaque #c54a061d, 6 chars> absent from 2 rows on page(s) [1]. ...
```

Pass `trustNames` for the names you are happy to show: `true` for a schema you wrote yourself, or a list of names. A name you pass as `id` is always shown.

```ts
const { schemas } = schemasFromMcpTools(toolList, {
  list_issues: { filters: ["project", "state"], trustNames: ["id", "state", "points"] },
});
// ! TOOL: declared field 'points' absent from 2 rows on page(s) [1]. ...
```

The mapping, in short: the rows are the schema itself if it is an array of objects, else a top-level array-of-objects property named `items`, `results`, `data`, `records`, `rows`, `entries` or `list`, or the only such property. Required properties become required fields, properties that allow `null` become `nullable`, and fields not in `required` become `optional`. Unless you name them, an integer property named `total_count`, `totalCount`, `total_results` or `totalResults` is the total, a boolean named `has_more`, `hasMore`, `has_next`, `hasNext`, `has_next_page` or `hasNextPage` the has-more flag, and a string named `next_cursor`, `nextCursor`, `next_page_token`, `nextPageToken`, `end_cursor` or `endCursor` makes the tool cursor-paged. A part that is not found is `null`. Local `$ref`, `allOf`, `anyOf` and `oneOf` are followed, and a cycle never loops. At most `MAX_FIELDS` (200) row fields are read. If no list of rows can be found, the conversion fails rather than guessing. The full rules are in [SPEC §1.3](../SPEC.md#13-schemas-from-json-schema).

## 9. Custom response adapters

An adapter tells the guard what to inspect in a handler's result. It returns one of:

- `{ response }`: inspect this object as the envelope;
- `{ error: true }`: count the call as failed;
- `{ note }`: record one of the fixed `NOTES`.

```ts
import { DigestGuard, NOTES } from "@shubhamcodess/qfl";

// A client that wraps every result as { ok, body }.
const guard = new DigestGuard(schemas, {
  adapter: (result: any) => {
    if (result?.ok === false) return { error: true };
    if (result && typeof result.body === "object") return { response: result.body };
    return { note: NOTES.noStructured };
  },
});
```

Notes are rendered verbatim, so an adapter must only return a note from `NOTES`. Never build a note from the result.

## 10. Command line

`qfl check` replays recorded calls through the same guard. Use it for regression tests, for reviewing a transcript, or from a language other than JavaScript. The `qfl` command comes with `@shubhamcodess/qfl`. In a project that has it installed, run it as `npx qfl`; to run it without installing, use `npx @shubhamcodess/qfl`. Don't run a bare `npx qfl` outside such a project, because npm would fetch the unrelated `qfl` package instead.

```bash
npx qfl check --schema schema.json --calls calls.json              # plain digest
npx qfl check --schema schema.json --calls calls.json --attributed # attributed digest
npx qfl check --schema schema.json --calls calls.json --json       # {"digest": "...", "error": null}
```

`schema.json` maps tool names to schemas. `calls.json` lists calls in the order they happened, each `{ "tool", "args", "response" }`, or `{ "tool", "args", "error": true }` for a call that failed. [Getting started](GETTING_STARTED.md#run-a-recording-through-the-cli) has a complete example.

## 11. Security checklist

QFL keeps tool text out of the digest. It doesn't make the rest of your agent safe. Before you ship:

- [ ] **Append the digest as runtime text**, after the script's output, not as a tool result.
- [ ] **Use one guard per script run and per user.** A shared guard leaks one user's calls into another's digest.
- [ ] **Keep `filterValues` to values you control.** Anything listed there is shown verbatim.
- [ ] **Vouch only for field names you have read.** With `trustNames`, a server's field names appear verbatim. Leave out any name you haven't checked.
- [ ] **Don't build notes or labels from tool output** in custom adapters or wrappers.
- [ ] **Remember the script's own output is not filtered.** If the script prints tool text, the model sees it. QFL adds no text of its own from tools.
- [ ] **Keep your other controls.** QFL is not a sandbox, an authorization check or a validator of business truth. A wrong value that matches the schema passes.
- [ ] **Pin and verify the package.** Install a fixed version of `@shubhamcodess/qfl` from npm and check it with `npm audit signatures`, or from this repository's [releases](https://github.com/shubhamcodess/qfl/releases) and check it with `SHA256SUMS` or `gh attestation verify` ([RELEASING.md](RELEASING.md#verifying-a-release)).

See [SECURITY.md](../SECURITY.md) to report a vulnerability, and the [architecture notes](ARCHITECTURE.md#injection-safety-boundary) for the full safety boundary.

## 12. Troubleshooting

**Every call to one tool reports undeclared fields.** The tool returns fields you didn't list. Add them to `fields`, mark them `optional`, or use `type: "any"`.

**Pages from different searches are mixed together.** A filter is missing from `filters`, so different queries share a group. Add every argument that changes the result set.

**Pages are counted as one.** The page or cursor argument has a different name. Set `request.page` or `request.cursor`.

**`tool declared total_count=non-integer`.** The response has no integer total where the schema expects it. Set `response.total`, or ignore it if the tool doesn't report one.

**The digest says calls had not finished.** You rendered before awaiting. Call `await guard.settled()` first, unless the script timed out.

**The digest is empty for an MCP tool.** The result has no `structuredContent` and no single JSON text block. Return `structuredContent`, or pass an `adapter`.

## 13. API reference

All exports come from `@shubhamcodess/qfl`. The MCP helpers are also available from `@shubhamcodess/qfl/mcp`.

| Export | Kind | Summary |
|---|---|---|
| `DigestGuard` | class | Wraps handlers and records observations. [Section 4](#4-observe-calls-with-digestguard). |
| `renderDigest(stats, options?)` | function | Renders the digest text. Never throws. [Section 5](#5-render-the-digest). |
| `guardMcpTools(handlers, schemas, options?)` | function | Wraps an MCP handler map, one guard per session. [Section 7](#7-recipe-an-mcp-server). |
| `mcpResultAdapter` | adapter | Reads MCP `CallToolResult` values. |
| `fromJsonSchema(schema, options?)` | function | One QFL schema from a JSON Schema. [Section 8](#8-build-schemas-from-json-schema). |
| `schemasFromMcpTools(tools, options?)` | function | QFL schemas for MCP tools that declare an `outputSchema`. |
| `MAX_FIELDS` | constant | `200`, the most row fields `fromJsonSchema` reads. |
| `ToolSchema` | class | A normalized schema, with defaults filled in. `cursorPaged` says whether the tool pages by cursor. |
| `labelValue(schema, filter, value)` | function | How a filter value appears in a call label. |
| `opaque(value)` | function | `<opaque #hash, N chars>` for any value, as in [SPEC §4](../SPEC.md#4-opaque-encoding). |
| `matchesType(value, type)` | function | The field type check the guard uses. |
| `readPath(object, path)` | function | Reads a key or dotted path, own properties only. |
| `pyStr(value)`, `pyRepr(value)` | functions | Python-compatible `str` and `repr`, used for labels and hashing. |
| `NOTES`, `isKnownNote(text)` | constants | The fixed note texts, and a check for them. |
| `HEADER`, `SUBHEAD`, `ATTRIBUTION_LEGEND`, `TOOL_RERUN_NOTE`, `STATE_PERSISTS`, `STATE_FRESH` | constants | The fixed lines of the digest. |
| `DEFAULT_ENVELOPE` | constant | `["items", "page", "has_more", "total_count"]`. |
| Types | | `SchemaDict`, `FieldSpec`, `FieldType`, `ResponseShape`, `RequestShape`, `Stats`, `GroupStats`, `PageLocations`, `ToolFn`, `ToolArgs`, `ResponseAdapter`, `GuardOptions`, `RenderOptions`, `McpGuardOptions`, `GuardedMcpTools`, `FromJsonSchemaOptions`, `McpToolDefinition`. |

`stats` and `GroupStats` are exported so you can log or test observations, but their shape may change between minor versions. The digest text is the stable contract, versioned by [SPEC.md](../SPEC.md).
