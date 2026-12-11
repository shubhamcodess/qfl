# Getting started with qfl

This guide takes you from an ordinary paginated tool handler to an execution digest your agent can use at the end of a run.

## Prerequisites

- Node.js 20 or newer
- An ESM TypeScript or JavaScript project
- Tool handlers that return JSON-like objects, synchronously or as a Promise

Install the package from npm:

```bash
npm install @shubhamcodess/qfl
```

Each version is also attached to a [GitHub release](https://github.com/shubhamcodess/qfl/releases/latest) as a tarball with a checksum and a build provenance attestation. See [RELEASING.md](RELEASING.md#verifying-a-release) to check one. The package is `@shubhamcodess/qfl`; the unscoped `qfl` and anything under the `@qfl` scope on npm don't belong to this project.

## The minimum response contract

qfl observes tool **responses**. For a list-style endpoint, declare:

- `id`: the item property that identifies a row; defaults to `id`
- `fields`: item fields and their expected types
- `filters`: request arguments that distinguish one result set from another
- `envelope`: accepted response properties; defaults to `items`, `page`, `has_more`, and `total_count`

```ts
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
```

The allowed field types are `str`, `num`, `int`, `bool`, and `any`. A field with no `type` accepts any non-null value. See [SPEC.md](../SPEC.md#11-tool-schema) for the exact rules.

## Wrap before registering or exposing a tool

qfl must wrap the exact handlers the agent will call:

```ts
const tools = guard.wrap({
  list_invoices: async ({ customer_id, status, page = 1 } = {}) =>
    billingClient.invoices.list({ customer_id, status, page }),
});

// Use `tools.list_invoices`, not `billingClient.invoices.list`, in the agent runtime.
const pageOne = await tools.list_invoices({ customer_id: "cus_123", status: "open", page: 1 });
const pageTwo = await tools.list_invoices({ customer_id: "cus_123", status: "open", page: 2 });
```

The wrapper returns what the original handler returned (a Promise result settles with the same value), and passes every argument through unchanged. A call that throws or rejects is counted and re-raised. If qfl cannot inspect a response, it records a safe note instead of interrupting the handler path.

## Render once, after the execution

After the agent has performed the related calls, render the digest and append it to the model-visible execution result:

```ts
import { renderDigest } from "@shubhamcodess/qfl";

await guard.settled(); // wait for calls still in flight
const digest = renderDigest(guard.stats);
agentContext.append(digest);
```

Do not generate a digest only before the agent starts: it summarizes observations made during the run.

## Keep unrelated queries separate

qfl groups observations by tool name plus the declared `filters`. Include every argument that changes the logical result set in `filters`:

```ts
const guard = new DigestGuard({
  search_orders: {
    filters: ["account_id", "query", "status"],
    fields: { id: { type: "str" }, status: { type: "str" } },
  },
});
```

Filter values appear in the digest's call label only when you chose them: numbers, booleans, strings of digits, and values you list in `filterValues`. Any other string, even a short one like `acct_42`, shows as an opaque token, because the script may have copied it from a tool and a short identifier can still spell an instruction. To show a fixed set of values verbatim, list them:

```ts
search_orders: {
  filters: ["status"],
  filterValues: { status: ["open", "past due"] },
  fields: { id: { type: "str" } },
}
```

Use a fresh guard for each agent run, and never share one between users:

```ts
const runGuard = guard.fork(); // same schemas, empty state
```

## Run a recording through the CLI

The CLI accepts a schema JSON document and an ordered list of recorded calls.

`schema.json`:

```json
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
```

`calls.json`:

```json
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
```

Run it:

```bash
npx qfl check --schema schema.json --calls calls.json
```

The `qfl` command comes with `@shubhamcodess/qfl`. In a project that has it installed, run it as `npx qfl`; to run it without installing, use `npx @shubhamcodess/qfl`. Don't run a bare `npx qfl` outside such a project, because npm would fetch the unrelated `qfl` package instead.

Add `--json` when a program needs a JSON envelope around the digest:

```bash
npx qfl check --schema schema.json --calls calls.json --json
```

## Next steps

- Read the [library guide](GUIDE.md) for every option, recipes for a code-mode runtime and an MCP server, and the API reference.
- Follow [Integration guide](INTEGRATION.md) for library, MCP-style, and replay patterns.
- See [Benchmarks](BENCHMARKS.md) for what QFL catches and what it costs per call.
- Read [Architecture](ARCHITECTURE.md) to understand state boundaries and safety properties.
- Treat [SPEC.md](../SPEC.md) as the canonical output contract when building compatible tooling.
