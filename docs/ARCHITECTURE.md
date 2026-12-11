# Architecture and safety model

qfl is an observation layer for structured tool results. It works with synchronous and Promise-returning handlers, forwards every argument unchanged, and does not change the result returned to the caller; it records schema-derived facts and renders them later as a compact digest.

## Data flow

```text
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
```

## Components

| Component | Responsibility |
|---|---|
| `ToolSchema` | Normalizes the tool's declared ID, fields, filters, and envelope. |
| `DigestGuard` | Wraps handlers and accumulates observations per tool/query group. |
| `renderDigest` | Converts state into the versioned, injection-safe text format. |
| `guardMcpTools` | Wraps a map of MCP handlers: inspects `structuredContent`, records `isError` results, and keeps one guard per MCP session. |
| `qfl check` | Replays ordered JSON call recordings through the same guard. |

## State model

A guard stores state by **tool name + filter label**. Within each group it accumulates:

- call count and distinct IDs
- repeated-ID count
- the most recently observed `total_count`
- page-to-`has_more` observations
- missing, null, wrong-type, and enum violations by declared field
- undeclared item and response-envelope keys
- calls that threw, rejected, or returned an MCP error, by requested page
- calls still in flight (Promise not yet settled)
- fixed guard notes when an object could not be inspected

Pagination is intentionally evaluated over the entire query group. This is why filter parameters such as `query`, `status`, or `account_id` should be declared, while `page` should normally be omitted from `filters`.

## Injection-safety boundary

The digest is intended to be appended to an agent's context. Therefore, raw output values cannot be copied into it.

qfl's renderer uses these rules:

- Only names the **caller chose** can appear verbatim: tool names, filter names and field names from a schema the caller wrote.
- Field names in a schema built from a server's `outputSchema` were written by the server, so they become opaque tokens unless the caller vouches for them with `trustNames` (SPEC §2.2).
- Tool-supplied names and values become `<opaque #hash, N chars>`.
- Filter values in the call label are chosen by the script, which often copies them from an earlier tool's output. They are shown only when they are numbers, booleans, null, strings of digits, or values the schema lists in `filterValues`; anything else, even a short identifier, becomes an opaque token (SPEC §2.1).
- Aggregate counts, declared IDs, integer page numbers, and schema labels remain readable.
- Schema lookups use own properties only, so a field named `constructor` or `__proto__` is checked like any other.
- Rendering never throws: circular, BigInt, very deep or hostile values are rendered safely, and a group that still cannot be rendered is replaced by a fixed note.
- A guard inspection failure becomes a safe note rather than an exception passed into the tool call.

The wire format and opaque encoding algorithm are specified in [SPEC.md](../SPEC.md).

## Lifecycle model

A `DigestGuard` represents one stream of related execution evidence: its digest covers every call made through it. Use one guard per agent run, and never share a guard between users or sessions, or one user's digest will describe another user's calls.

```ts
const base = new DigestGuard(schemas);

async function runAgent(handlers) {
  const guard = base.fork();          // same schemas, empty state
  const tools = guard.wrap(handlers);

  await agent.execute(tools);         // the script calls tools.*, sync or async
  await guard.settled();              // wait for any call still in flight
  return renderDigest(guard.stats);
}
```

If a digest is rendered while calls are still running (for example when a script times out), it says how many had not finished. `reset()` clears a guard's state when a fresh fork is not convenient.

For MCP servers, `guardMcpTools` keeps one guard per session automatically (see the [Integration guide](INTEGRATION.md) and the [library guide](GUIDE.md#7-recipe-an-mcp-server)).

## Boundaries and non-goals

- qfl does not fetch more pages, retry requests, or change control flow.
- qfl cannot detect a value that is plausible and schema-compliant but semantically false.
- qfl does not authenticate tools, enforce authorization, sanitize a server, or sandbox execution.
- A Promise-returning handler's result is returned as a new Promise that settles with the same value or reason after qfl has observed it.

Use qfl alongside transport security, authorization, schema validation, domain validation, and agent-level retry or escalation policies.
