# Architecture and safety model

qfl is a synchronous observation layer for structured tool results. It does not change the result returned to the caller; it records schema-derived facts and renders them later as a compact digest.

## Data flow

```text
  declared schema                 guarded tool handler                       agent context
┌─────────────────┐          ┌─────────────────────────┐               ┌──────────────────┐
│ ID, fields,     │  config  │ invoke original handler │   unchanged   │ original result  │
│ filters,        ├─────────►│ observe returned object  ├──────────────►│ remains available│
│ envelope        │          │ accumulate group state   │               └──────────────────┘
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
| `guardMcpTools` | Filters and wraps a map of MCP-style handlers with declared schemas. |
| `qfl check` | Replays ordered JSON call recordings through the same guard. |

## State model

A guard stores state by **tool name + filter label**. Within each group it accumulates:

- call count and distinct IDs
- repeated-ID count
- the most recently observed `total_count`
- page-to-`has_more` observations
- missing, null, wrong-type, and enum violations by declared field
- undeclared item and response-envelope keys
- safe guard notes when an object could not be inspected

Pagination is intentionally evaluated over the entire query group. This is why filter parameters such as `query`, `status`, or `account_id` should be declared, while `page` should normally be omitted from `filters`.

## Injection-safety boundary

The digest is intended to be appended to an agent's context. Therefore, raw output values cannot be copied into it.

qfl's renderer uses these rules:

- Only field names from the **caller-provided schema** can appear verbatim.
- Tool-supplied names and values become `<opaque #hash, N chars>`.
- Aggregate counts, declared IDs, page numbers, and schema labels remain readable.
- A guard inspection failure becomes a safe note rather than an exception passed into the tool call.

The wire format and opaque encoding algorithm are specified in [SPEC.md](../SPEC.md).

## Lifecycle model

A `DigestGuard` represents one stream of related execution evidence. Create a guard per agent run or call `reset()` before a new independent run.

```ts
const guard = new DigestGuard(schemas);
const tools = guard.wrap(handlers);

// Agent performs a related set of calls through `tools`.
const digest = renderDigest(guard.stats);

// Begin an unrelated run.
guard.reset();
```

## Boundaries and non-goals

- qfl does not fetch more pages, retry requests, or change control flow.
- qfl cannot detect a value that is plausible and schema-compliant but semantically false.
- qfl does not authenticate tools, enforce authorization, sanitize a server, or sandbox execution.
- The current implementation observes synchronous handlers. Promise-returning handlers need an async-aware wrapper before their resolved responses can be inspected.

Use qfl alongside transport security, authorization, schema validation, domain validation, and agent-level retry or escalation policies.
