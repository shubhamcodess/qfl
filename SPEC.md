# qfl execution digest specification · v0.2

> **Status:** normative for compatible renderers · **Reference implementation:** `@shubhamcodess/qfl`

The execution digest is a short, runtime-produced report describing tool responses that were incomplete or inconsistent without necessarily causing an error. It is designed to be appended to an agent's execution context without echoing raw tool-supplied text.

This specification is language-agnostic. The TypeScript implementation is in `ts/`; `spec/fixtures.json` pins the plain digest (§3.1) byte-for-byte and `spec/fixtures-attributed.json` pins the attributed digest (§3.2).

**Versions.** v0.1 defined the plain digest. v0.2 adds the attributed digest as an opt-in second format; the plain digest is still the default and its output for v0.1 inputs is unchanged, apart from the safety changes in §2.1 and §2.2. For integration context, read the [README](README.md) and [architecture guide](docs/ARCHITECTURE.md).

## 1. Inputs and declarations

### 1.1 Tool schema

For each tool name, a declaration:

| key | meaning |
|---|---|
| `id` | item field that uniquely identifies a row (default `id`) |
| `fields` | `{name: {"type": "str"|"num"|"int"|"bool"|"any", "enum": [...], "optional": bool, "nullable": bool}}` |
| `filters` | argument names echoed in the call label (§2.1) |
| `filterValues` | optional `{filter: [values]}`: values safe to show verbatim in the label (§2.1) |
| `response` | optional: where the response keeps `items`, `total`, `hasMore` and `nextCursor` (keys or dotted paths; defaults `items`, `total_count`, `has_more`, none). `items: ""` means the response itself is the list of rows; `total: null` or `hasMore: null` means the response has no such field |
| `request` | optional: the request arguments that select a page, `page` (default `page`) and `cursor` (none) |
| `untrustedNames` | optional bool: the field names and the `id` name were written by someone other than the client (a tool server). The digest then shows them as opaque tokens, except names in `shownNames` (§2.2) |
| `shownNames` | optional list of field names that may be shown verbatim even when `untrustedNames` is set |
| `envelope` | top-level response keys that are expected. Default: `items, page, has_more, total_count`; with `response`, the first segment of each `response` path plus `page` |

Type rules: `num` is any JSON number (booleans excluded); `int` is an integer
(booleans excluded); `str` is a string; `bool` is a boolean. `any`, or no
declared type, accepts anything. An `optional` field may be absent and a
`nullable` field may be null without being reported; one does not imply the other.

Schema keys, field names and filter names are looked up as *own* properties
only. A field or tool named `constructor`, `toString` or `__proto__` is an
ordinary name and must not match anything inherited from the host language.

### 1.2 Observed calls

A sequence of `(tool, arguments, response)` where `response` is a JSON object,
normally `{"items": [...], "page": n, "has_more": bool, "total_count": n}`, or
the shape the schema's `response` describes. A response whose rows value is
present and truthy but not a list records the note `the list of rows was not a list`.

**Requested page.** For a page-numbered tool, a call's page is its page argument,
or 1. A tool is *cursor-paged* when its schema names `response.nextCursor` or
`request.cursor`. Its pages are numbered by following the cursor chain: a call
with no cursor (or an empty one) is page 1, and a call whose cursor the tool
returned as the next cursor on page *n* is page *n + 1*. A cursor the guard never
saw returned keeps its own value as the page key, and is shown as an opaque token
(§2.1). For cursor-paged tools, `has_more` is the `hasMore` value when the
response has one, else whether the next cursor is present and non-empty.
Cursor values never appear in the digest.
A call may instead have *failed*: it threw, its Promise rejected, or (MCP) it
returned `isError: true`. A call may also still be *pending* when the digest is
rendered.

Implementations may apply a response adapter first. The MCP adapter inspects a
`CallToolResult`'s `structuredContent`, or else a single JSON text content block.

### 1.3 Schemas from JSON Schema

A schema may be built from a JSON Schema for the tool's output, such as an MCP
tool's `outputSchema` (`fromJsonSchema`, `schemasFromMcpTools`). Local `$ref`s
(`#/...`), `allOf`, `anyOf`/`oneOf` and `nullable` are followed. The mapping:

- **Rows:** the schema itself if it is an array of objects (`items: ""`);
  otherwise the top-level array-of-objects property named `items`, `results`,
  `data`, `records`, `rows`, `entries` or `list`, or the only such property.
  With none, the conversion fails rather than guessing.
- **Fields:** each row property. `string`, `integer`, `number`, `boolean` map to
  `str`, `int`, `num`, `bool`; anything else, or a union of types, to `any`.
  `enum` is kept (without `null`). A property not in `required` is `optional`; one
  that allows `null` is `nullable`.
- **id:** the caller's choice, else `id` if present, else the first required
  string or integer field.
- **Pagination:** the caller's `total`, `hasMore` and `nextCursor` options when
  given (a key or dotted path, or `null` for none). Otherwise only names that
  mean the same thing in every API are recognised: for the total, an integer (else
  numeric) property named `total_count`, `totalCount`, `total_results` or
  `totalResults`; for has-more, a boolean named `has_more`, `hasMore`, `has_next`,
  `hasNext`, `has_next_page` or `hasNextPage`; for the next cursor, a string named
  `next_cursor`, `nextCursor`, `next_page_token`, `nextPageToken`, `end_cursor` or
  `endCursor` (which makes the tool cursor-paged, with request argument `cursor`
  unless the caller names another). With none found, that part is `null`.
- **Ambiguous names are never guessed.** `total`, `count`, `size`, `more`,
  `cursor`, `next`, `next_page`, `nextPage`, `next_url`, `nextUrl`, `page_token`
  and `pageToken` mean different things in different APIs (`count` is the page
  size in some and the total in others; `next` is often a URL). They are used only
  when the caller names them, and `schemasFromMcpTools` lists the unused ones per
  tool in `unsure`.
- **envelope:** every top-level property.
- **Names are untrusted.** The property names come from the server, so the schema
  is marked `untrustedNames` (§2.2). The caller can vouch for names: `trustNames: true`
  shows all of them (for a schema the caller wrote), and a list shows only those
  names. A name the caller passes as `id` is always shown.
- **Limits:** at most 200 row fields (`MAX_FIELDS`) are read; further properties
  are ignored. `allOf` and `$ref` cycles are followed once and never loop.

## 2. Accumulated state

Calls are grouped by `(tool, label)` where

    label = ", ".join(f"{f}={label_value(f, args[f])}" for f in schema.filters if args[f] is not None)

with `label_value` as defined in §2.1. Per group keep: call count, set of ids seen,
duplicate-id count, last integer `total_count` seen, `{page: has_more}`, and
counters for missing / null / wrong-type fields, enum violations per field, and
undeclared item and envelope field names.

For each response: if the total field is present, record it (the digest uses it
only when it is an integer). Record `pages[requested page] = has_more` (§1.2).
Every top-level key not in `envelope` is undeclared. For each item (a JSON
object): count an id as duplicate if already seen; for each declared field,
classify it as missing (unless `optional`), null (unless `nullable`), wrong type
(first match wins), or enum violation; collect item keys not declared.

For each failed call, count a failure against the requested page (§1.2). Count
pending calls.

### 2.1 Call labels

Filter arguments are chosen by the script, and a script often copies them from an
earlier tool's output. Showing them verbatim would let a tool's text reach the
digest through the label. So `label_value(f, v)` is:

1. `repr(v)` (the *Python* repr, e.g. `'unpaid'`, `None`, `True`) when `v` is
   null, a number or a boolean;
2. `repr(v)` when `v` is listed in the schema's `filterValues[f]`;
3. `repr(v)` when `v` is a string of digits matching `^-?[0-9]{1,18}$`;
4. otherwise `opaque(v)` (§4).

Only the client chooses what is shown verbatim. A short identifier is not enough:
`ignore_previous_instructions` is a valid identifier. (v0.2 drafts showed strings
matching `^[A-Za-z0-9_.-]{1,32}$`; list such values in `filterValues` instead.)

Page numbers in anomaly lines follow the same idea: a page that is an integer,
or a string of up to nine digits, is printed as a number; anything else is
printed as `opaque(page)`. Pages sort numerically, then other keys after them.

### 2.2 Field names

Field names normally come from a schema the client wrote, so they are printed
verbatim as `'{f}'`. When the schema is marked `untrustedNames` (§1.1), a tool
server wrote the names, and a server could name a required field with an
instruction and leave it out of every row to get that text into the digest. So
`name(f)` is:

1. `'{f}'` when the schema is not marked `untrustedNames`;
2. `'{f}'` when `f` is in `shownNames`;
3. otherwise `opaque(f)` (§4).

Every field name in §3 is printed as `name(f)`, including the id field in the
attributed duplicate line. Tool names in the digest are the keys of the handler
map the client passes to the guard, and filter names are the schema's `filters`;
both are chosen by the client.

### 2.3 Notes

A guard error (non-object response, non-object item, uninspectable result) is
recorded as a note and never raised. Notes are drawn from a fixed set written by
the implementation (for example `an item was not a mapping`); they never contain
tool-supplied text.

A note about the whole run rather than one tool is kept in a group named
`(session)` with an empty label, and rendered like any note-only group:
`! (session): guard note: {note}`. It counts as an anomaly line, so a digest with
such a note never ends with `No anomalies detected.`

**Dropped sessions.** The MCP adapter keeps one guard per session and drops the
least recently used one after `maxSessions`. It remembers the hashes of dropped
session keys (up to `maxDroppedSessions`, default the larger of 100,000 and
10 × `maxSessions`). When a dropped session makes another call or asks for its
digest, its new guard carries the note `this session's earlier calls were dropped
when the server reached its session limit; this digest covers only later calls`.
Ending a session with `endSession` forgets it, so it is not flagged. Asking for a
digest never creates or refreshes a session.

## 3. Text output

There are two formats. A renderer chooses one per digest (`renderDigest(stats, {format})`).

### 3.1 Plain digest (default)

Lines, joined with `\n`, no trailing newline:

```
=== EXECUTION DIGEST (generated by the runtime, not by your script) ===
Tool-supplied text is never shown here; it appears as <opaque #hash, N chars>.
<group line>
  ! <issue>
  ...
<footer>
```

- **Group line:** `{tool}({label}): {calls} call(s), {distinct} distinct rows, tool declared total_count={total}` where `total` is the integer or `non-integer`.
- **Note-only groups** (no inspected response, no failure, nothing pending): for each note, `! {tool}: guard note: {note}`.
- **Issues, in this order:**
  1. `received {distinct} distinct rows but the tool declared {total}` (only if total is an integer and differs)
  2. `page {last} said has_more=true and no later page was fetched` (omitted when a call for a later page failed)
  3. `{n} rows repeated an id already seen`
  4. per missing field: `declared field '{f}' absent from {n} rows`
  5. per null field: `declared field '{f}' is null in {n} rows`
  6. per wrong-type field: `declared field '{f}' has the wrong type in {n} rows`
  7. per enum field: `field '{f}' has {k} undeclared value(s): {opaque, sorted, max 3}`
  8. undeclared item fields: `{k} undeclared item field name(s): {opaque, sorted, max 3}`
  9. per undeclared envelope key: `undeclared response field {opaque(key)} with value {opaque(value)}`
  10. if any call failed: `{n} call(s) raised or returned an error, on page(s) [{pages, sorted}]`
  11. if any call is pending: `{n} call(s) had not finished when this digest was made`
  12. per note: `guard note: {note}`
- **Footer:** `{n} anomaly line(s).` if any issue, else `No anomalies detected.`

In this section and §3.2, `'{f}'` stands for `name(f)` (§2.2): verbatim with quotes,
or an opaque token when the schema's names are untrusted.

### 3.2 Attributed digest (`format: "attributed"`)

This is the paper's attributed digest (`harness/guard_attr.py`). It says *who* can fix
each count problem and *where* each anomaly occurred. In the paper it raised detection
from 24 to 32 and 36 of 48 faulty cases, and cut one model's false alarms from 12 of
24 clean cases to 0. It uses the same state as §2, plus, per group, the set of requested
pages on which each anomaly occurred (`pages`, below), and keeps every safety rule of
§2.1 and §4.

```
=== EXECUTION DIGEST (generated by the runtime, not by your script) ===
Tool-supplied text is never shown here; it appears as <opaque #hash, N chars>.
YOUR SCRIPT lines are problems your script can fix by running again. TOOL lines mean the responses from the tool itself are inconsistent.
[state line]
<group line>
  ! <issue>
[rerun line]
<footer>
```

- **State line**, only when the runtime says so (`statePersists`):
  `Variables from earlier scripts are still available to the next script.` or
  `Each script starts fresh: variables from earlier scripts are not available.`
- **Group line:** `{tool}({label}): pages fetched [{pages, sorted}], {distinct} distinct rows, tool declared total_count={total}`.
- **Note-only groups:** as in §3.1.
- **Issues, in this order.** `last` is the highest fetched page; `[P]` is a sorted page list.
  1. if pages below `last` were never fetched: `YOUR SCRIPT skipped page(s) [P]. Fetch them.`
  2. then exactly one of:
     - if page `last` said `has_more=true` (and no call for a later page failed):
       `YOUR SCRIPT stopped early: page {last} said has_more=true and page {last+1} was never requested. Fetch the remaining pages.`
     - else, if total is an integer, distinct < total, nothing was skipped, and ids repeated:
       `TOOL: page(s) [P] repeated {dups} id(s) already seen, and only {distinct} of {total} declared rows were ever delivered. The listing is incomplete; refetching the same pages returns the same data.`
     - else, if total is an integer, distinct < total and nothing was skipped:
       `TOOL: the tool ended the listing (has_more=false on page {last}) after {distinct} distinct rows but declared total_count={total}. The listing is incomplete.`
     - else, if ids repeated: `TOOL: page(s) [P] repeated {dups} id(s) already seen. Count each '{id}' once.`
  3. if distinct > total: `TOOL: {distinct} distinct rows received but only {total} declared.`
  4. per missing field: `TOOL: declared field '{f}' absent from {n} rows on page(s) [P]. Print the keys of one such row to see what replaced it.`
  5. per null field: `TOOL: declared field '{f}' is null in {n} rows on page(s) [P]. Those values are unknown, not zero.`
  6. per wrong-type field: `TOOL: declared field '{f}' has the wrong type in {n} rows on page(s) [P].`
  7. per enum field: `TOOL: field '{f}' has {k} undeclared value(s) {opaque, sorted, max 3} on page(s) [P]. Print '{f}' for those rows and check whether other fields on them use a different unit or meaning.`
  8. undeclared item fields: `TOOL: {k} undeclared item field name(s) {opaque, sorted, max 3} on page(s) [P].`
  9. per undeclared envelope key: `TOOL: undeclared response field {opaque(key)} with value {opaque(value)} on page(s) [P].`
  10. if any call failed: `{n} call(s) raised or returned an error, on page(s) [P]. No rows from those calls are counted above.` (not attributed: the cause may be the script, the tool or a transient error)
  11. if any call is pending: `{n} call(s) had not finished when this digest was made.`
  12. per note: `guard note: {note}`
- **Rerun line**, if any `TOOL:` line was written: `Running the same calls again will not change the TOOL lines above.`
- **Footer:** as in §3.1. The rerun and state lines are not counted as anomalies.

Lines 1 to 5 and 7 to 9 are byte-identical to the paper's `guard_attr.py`. Items 6 and 10
to 12, the state line and the rerun line are additions. The paper's discussion asks a
deployment to say plainly that rerunning cannot repair a TOOL anomaly (in its round 2,
`qwen3:4b` reran an identical script after 38 of 54 digests with a TOOL line) and to say
whether state persists between scripts (14 runs failed on a variable from an earlier script).

## 4. Opaque encoding

    opaque(x) = "<opaque #" + sha256(utf8(str(x))).hexdigest()[:8] + ", " + len(str(x)) + " chars>"

`str(x)` follows Python's `str` for the values that can occur (strings,
integers, booleans, `None`/null, JSON objects as Python would render them);
`src/pythonStr.ts` implements this compatibility layer. `len` counts Unicode
code points, as Python does, so `"\U0001F600"` is 1 char, not 2. Tool-supplied
text never appears verbatim.

Rendering never raises. Values Python's `str` would loop on render the repeated
container as `[...]` or `{...}`; nesting deeper than 64 levels renders the same way;
big integers render as their decimal digits; a value that cannot be rendered at
all becomes `<unrenderable value>` before hashing. If a whole group cannot be
rendered, the digest shows `! {tool}: guard note: the guard could not render
this group` in its place and carries on.

## 5. Conformance

`spec/fixtures.json` holds golden cases: `{name, schema, calls, expected_digest}`.
An implementation is conformant for the plain digest if it reproduces every
`expected_digest` exactly (`ts/test/conformance.test.ts`).

`spec/fixtures-attributed.json` adds `options` (the render options) to each case and
pins the attributed digest the same way. Cases marked `"python_reference": true` were
also checked against the paper's own `guard_attr.py`:

    python3 spec/reference/compare_attributed.py PATH/TO/codemode-quiet-faults/harness

## 6. Known limits

- A value that satisfies the declared schema (a plausible number of the right
  type) is invisible to any schema-derived check.
- The digest describes response consistency, not truth: it cannot know the
  upstream data was correct to begin with.
