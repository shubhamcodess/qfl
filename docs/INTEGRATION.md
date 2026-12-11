# Integration guide

qfl is intentionally small: create one `DigestGuard`, wrap the tool handlers an agent will invoke, and render its digest when the execution is complete.

## Integration checklist

1. Identify list-like tools whose answers influence an agent's conclusion.
2. Define an output schema for each tool.
3. Include all query-defining arguments in `filters`.
4. Replace the handlers exposed to the agent with guarded handlers.
5. Append one digest after the related calls complete.
6. Reset the guard before a new, unrelated execution.

## Application handler map

Use this when the application owns a map of local handlers.

```ts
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
```

For a code-mode agent, prefer the attributed format, and tell the model whether its variables survive between scripts:

```ts
const digest = renderDigest(guard.stats, { format: "attributed", statePersists: false });
```

If a script times out, still render and return the digest for the calls it made: calls that had not finished are reported as such, and the model can see how far its script got.

Keep the `guard` reachable until all calls for that execution are complete. A new guard instance is an equally valid alternative to `guard.reset()`.

## MCP servers

`guardMcpTools` wraps a `{ name: handler }` map for an MCP server.

```ts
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
```

What the adapter does:

- **Async and arguments.** Handlers may be async. Every argument is forwarded, so `extra` (session id, auth info, abort signal) still reaches your handler.
- **MCP results.** It inspects `structuredContent`; if there is none, it parses a single JSON text block. A result with `isError: true` is counted as a failed call. A result with neither is recorded as a fixed note. A handler that returns the envelope object directly is inspected as is.
- **Sessions.** It keeps one guard per session, keyed by `extra.sessionId` (override with `sessionKey`). The least recently used session is dropped after `maxSessions` (default 1000), and `droppedSessions` counts how many were. A dropped session that calls again or asks for its digest gets a digest that says its earlier calls were dropped, so it never reads as clean. Call `endSession` when a session closes, so its key is forgotten. Calls without a session id go to `guard`.
- **Undeclared tools** are passed through unchanged.

If your tools already declare an `outputSchema`, build the qfl schemas from it instead of writing them by hand:

```ts
import { schemasFromMcpTools } from "@shubhamcodess/qfl";

const { schemas, skipped, unsure } = schemasFromMcpTools(toolDefinitions, {
  list_issues: { filters: ["project", "state"] },
});
// `skipped` names tools with no outputSchema, or whose output is not a list of rows.
// `unsure` names response fields such as `count` or `next` that were not used (see below).
```

Required properties become required fields, properties that allow `null` become `nullable`, and a `nextCursor`-style property makes the tool cursor-paged. See [SPEC §1.3](../SPEC.md) for the exact mapping.

The field names in an `outputSchema` are written by the tool server, so the digest shows them as opaque tokens by default. Otherwise a server could declare a required field named with an instruction, leave it out of every row, and have that text printed in the digest. Pass `trustNames` per tool for names you are happy to show: `true` when you wrote that schema yourself, or a list of names. A name you pass as `id` is always shown.

Pagination fields are only recognised by names that mean the same thing everywhere, such as `total_count`, `has_more` and `next_cursor`. Names like `count`, `total` or `next` mean different things in different APIs (in Django REST Framework, `count` is the total and `next` is a URL), so qfl never guesses them and lists them in `unsure`. Name the fields yourself, or pass `null` when there is none:

```ts
schemasFromMcpTools(toolDefinitions, {
  list_orders: { total: "count", hasMore: null, nextCursor: null },
});
```

```ts
const { schemas } = schemasFromMcpTools(toolDefinitions, {
  list_issues: { filters: ["project", "state"], trustNames: ["id", "state", "points"] },
});
```

## Other response shapes

The default envelope is `{ items, page, has_more, total_count }`. For any other shape, say where each part is:

```ts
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
```

With a cursor, qfl numbers the pages by following the chain, so a next cursor the script never followed is reported like an unfetched page. Cursor values never appear in the digest. Mark a field `optional` if it may be absent and `nullable` if it may be null.

## Recorded-call replay

The `qfl check` command lets you test a recording, review a regression, or run a fixture in CI without changing application code.

```bash
npx qfl check --schema schema.json --calls calls.json
```

Run it as `npx qfl` in a project that has `@shubhamcodess/qfl` installed, or as `npx @shubhamcodess/qfl` without installing.

Each call must be ordered exactly as it occurred. A call that failed is recorded as `{ "tool": ..., "args": ..., "error": true }`:

```json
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
```

## Schema choices that matter

### Declare identity explicitly

Choose a stable item-level ID. qfl uses it to count distinct rows and detect repeated results.

```ts
{ id: "invoice_id", fields: { invoice_id: { type: "str" } } }
```

### Scope query groups with `filters`

Rows from different logical queries should not be compared with one another. qfl groups calls by tool and a label made from the declared filter values.

```ts
{ filters: ["account_id", "status", "query"] }
```

Do not include page number in `filters`; qfl needs all pages of one query in the same group.

### Model the envelope you actually expect

The default accepted envelope is:

```ts
["items", "page", "has_more", "total_count"]
```

Override `envelope` for a response with extra known structural keys. qfl otherwise flags undeclared response properties.

```ts
{ envelope: ["items", "page", "has_more", "total_count", "next_cursor"] }
```

A response that pages with a cursor doesn't need `next_cursor` in the envelope: declare it with `response.nextCursor` and `request.cursor` instead (see [Other response shapes](#other-response-shapes) above), and qfl checks the cursor chain the same way it checks page numbers.

## Operational guidance

- **Use one guard per agent run or session.** `guard.fork()` gives a guard with the same schemas and empty state. Never share a guard between users.
- **Wait for calls in flight** with `await guard.settled()` before rendering, unless the run timed out; the digest then says how many calls had not finished.
- **Append the digest as system/runtime-produced context**, not as untrusted tool text.
- **Render at the run boundary.** A digest is cumulative and makes most sense after the agent has stopped gathering evidence.
- **Preserve raw responses outside the digest** when the application needs them; qfl intentionally does not echo them.
- **Observe the right tools first.** List/search tools with pagination and structured rows generally yield the strongest signals.
- **Use normal application validation as well.** qfl reports response consistency; it does not establish business truth.

For the full API and more recipes, read the [library guide](GUIDE.md). For precise detection and rendering behavior, use [SPEC.md](../SPEC.md) as the source of truth.
