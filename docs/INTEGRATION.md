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
import { DigestGuard, renderDigest } from "@qfl/core";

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
  list_projects: ({ organization, page = 1 } = {}) =>
    projectService.list({ organization, page }),
});

const result = guardedTools.list_projects({ organization: "acme", page: 1 });
const digest = renderDigest(guard.stats);
```

Keep the `guard` reachable until all calls for that execution are complete. A new guard instance is an equally valid alternative to `guard.reset()`.

## MCP-style handler map

`guardMcpTools` is a convenience adapter for a `{ name: handler }` map.

```ts
import { guardMcpTools } from "@qfl/core/mcp";
import { renderDigest } from "@qfl/core";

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

const { handlers, guard } = guardMcpTools(
  {
    search_catalog: ({ query, page = 1 } = {}) => catalog.search({ query, page }),
    health: () => ({ ok: true }),
  },
  schemas,
);

// `handlers` includes only schema-declared tools. Register it with your MCP layer.
// Once the agent's relevant tool calls are done:
const digest = renderDigest(guard.stats);
```

The adapter deliberately filters out handlers without a schema. If you want a tool observed, add a schema for it.

## Recorded-call replay

The `qfl check` command lets you test a recording, review a regression, or run a fixture in CI without changing application code.

```bash
qfl check --schema schema.json --calls calls.json
```

Each call must be ordered exactly as it occurred:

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

Note that qfl's pagination continuity check uses `args.page` and response `has_more`; cursor-only pagination requires an integration-level convention or a custom check today.

## Operational guidance

- **Append the digest as system/runtime-produced context**, not as untrusted tool text.
- **Render at the run boundary.** A digest is cumulative and makes most sense after the agent has stopped gathering evidence.
- **Preserve raw responses outside the digest** when the application needs them; qfl intentionally does not echo them.
- **Observe the right tools first.** List/search tools with pagination and structured rows generally yield the strongest signals.
- **Use normal application validation as well.** qfl reports response consistency; it does not establish business truth.

For precise detection and rendering behavior, use [SPEC.md](../SPEC.md) as the source of truth.
