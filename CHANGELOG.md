# Changelog

All notable changes to qfl are documented here. This project follows [Semantic Versioning](https://semver.org/).

## [Unreleased]

## [1.0.3] — 2026-12-11

### Fixed

- The README's images, buttons and links now work on npmjs.com. They used paths relative to the repository root, which npm resolves against the package's `ts/` folder, so the images were broken there. They now use full GitHub addresses. No code changes.
- The README installs a GitHub release download from the latest release, so it no longer names a version.

## [1.0.2] — 2026-12-11

### Changed

- The npm package is now named `@shubhamcodess/qfl`: install it with `npm install @shubhamcodess/qfl` and import from `"@shubhamcodess/qfl"` and `"@shubhamcodess/qfl/mcp"`. npm refused the unscoped `qfl` from 1.0.1 as too similar to existing packages, so 1.0.1 was never published to npm. The unscoped `qfl` and the `@qfl` scope on npm don't belong to this project. The code is the same as in 1.0.0, and the command-line tool is still `qfl`.
- The release tarball keeps the name `qfl-X.Y.Z.tgz`.
- The docs run the command-line tool as `npx qfl` and warn against a bare `npx qfl` outside a project that has the package installed, which would fetch the unrelated `qfl` package.

## [1.0.1] — 2026-12-11

### Changed

- The npm package is now named `qfl`: install it with `npm install qfl` and import from `"qfl"` and `"qfl/mcp"`. Version 1.0.0 was named `@qfl/core`, but it was never published to npm, and the `@qfl` scope on npm belongs to someone else, so don't install anything under it. The code is the same as in 1.0.0.
- The release tarball is now `qfl-X.Y.Z.tgz` (it was `qfl-core-X.Y.Z.tgz`).
- The README, getting-started guide and library guide install from npm.

## [1.0.0] — 2026-12-11

The first release. QFL implements the injection-safe execution digest from the paper [*The Blind Script: Quiet Tool Faults in Code-Mode Agents and an Injection-Safe Execution Digest*](https://github.com/shubhamcodess/codemode-quiet-faults) and is ready for real code-mode runtimes and MCP servers. Install it from the GitHub release; it is not on npm yet.

### Highlights

- **Two digest formats.** The safe digest, and the paper's attributed digest (`format: "attributed"`, `qfl check --attributed`), which labels each problem as YOUR SCRIPT (fetch what you skipped) or TOOL (the data is inconsistent). 10 of its golden fixtures match the paper's Python reference byte for byte.
- **Async tools and MCP.** Promise-returning handlers are observed when they settle, and `guardMcpTools` reads `structuredContent` and `isError` and keeps one guard per MCP session.
- **Any response shape.** `response` and `request` describe where rows, totals, has-more flags and cursors are, cursor chains are followed, and `fromJsonSchema()` and `schemasFromMcpTools()` build schemas from an MCP `outputSchema`.
- **Security and correctness fixes.** Tool text no longer reaches the digest through call labels or server-written schema field names, rendering never throws, fields named like `constructor` are checked, and a dropped MCP session no longer gets a clean digest. Details below.
- **Release.** Each release is built, tested and attested by CI and published as a GitHub release with the npm tarball, its checksum and a signed build provenance attestation.

### Fixed

- A session dropped by `guardMcpTools` after `maxSessions` used to get a clean digest. Its digest now carries a `(session)` note that its earlier calls were dropped, so it never reads as clean. `digestFor` no longer creates or refreshes a session, so asking for a digest cannot drop another one. `droppedSessions` counts drops, and `maxDroppedSessions` bounds how many dropped keys are remembered (SPEC §2.3).
- Call labels no longer show short identifiers verbatim. A value such as `ignore_previous_instructions` copied from tool output could carry an instruction. Labels now show only numbers, booleans, digit strings and values declared in `filterValues` (SPEC §2.1).
- `hf-datasets-results.json` counted rows once per fault run: `real_rows_used` held the number of outcomes and `rows_dropped_for_schema_homogeneity` added up across runs. Rows are now counted once per tool, in `rows_per_tool`, with repeats counted separately.
- SUPPORT.md, CONTRIBUTING.md and the issue chooser pointed questions to GitHub Discussions, which this repository does not have. They now point to Issues, and blank issues are allowed for questions.
- `fromJsonSchema()` no longer guesses that `count` or `total` is the row total, `more` is the has-more flag, or `next` or `cursor` is a cursor; these mean different things in different APIs. Pass `total`, `hasMore` or `nextCursor` to name them, or `null` for none, and `schemasFromMcpTools()` now lists unused ones per tool in `unsure`. A response part that is not found is `null` rather than a default name (SPEC §1.3).
- Promise-returning handlers are now observed when they settle. Previously an async tool was recorded as an empty response and the digest reported no anomalies, even for a truncated listing.
- Wrapped handlers now receive every argument, not only the first. MCP handlers get their `extra` (session id, auth info, abort signal) again.
- Guard notes are now reported for every group, not only for groups with no inspected response.
- Field, filter and tool names such as `constructor`, `toString` or `__proto__` are checked as ordinary names. Previously a declared field with one of these names was never reported missing.
- Filter values in the call label are no longer copied verbatim. A value copied from tool output could put that tool's text into the digest; it now shows as an opaque token unless it is a number, a boolean or declared in `filterValues`.
- Rendering a digest never throws. BigInt values, circular objects, very deep nesting and objects whose getters throw used to crash the renderer and lose the whole digest.
- `opaque()` now hashes and counts characters the way the Python reference does (code points, Python `str`), so both implementations give the same token for the same value.
- Page numbers sent as numeric strings sort numerically, and a non-numeric page is shown as an opaque token.

### Added

- Tools whose responses are not shaped like `{items, page, has_more, total_count}` can now be checked. A schema's `response` names where the rows, total, has-more flag and next cursor are (keys or dotted paths such as `meta.total`), `items: ""` handles a bare list, and `request` names the page or cursor argument.
- Cursor pagination: pages are numbered by following the cursor chain, so an unfollowed next cursor is reported like an unfetched page. Cursor values never appear in the digest.
- `optional` and `nullable` on a field, so a field that may be absent or null is not reported.
- `fromJsonSchema()` and `schemasFromMcpTools()` build schemas from JSON Schema, including MCP `outputSchema`, with local `$ref`, `allOf`, `anyOf`/`oneOf` and nullability (SPEC §1.3).
- A rows value that is not a list records the note `the list of rows was not a list`.
- Field names in a schema built from JSON Schema are written by the tool server, so the digest shows them as opaque tokens unless the caller lists them in `trustNames` (or passes `trustNames: true`). A server can no longer put text into the digest by declaring a field named with an instruction and leaving it out of its rows. Schemas carry this as `untrustedNames` and `shownNames` (SPEC §2.2). `fromJsonSchema()` reads at most `MAX_FIELDS` (200) row fields and does not loop on a cyclic `allOf`.

- The paper's attributed digest, as an opt-in second format: `renderDigest(stats, { format: "attributed" })`, `digestFor(session, { format: "attributed" })` and `qfl check --attributed`. Each count problem is labelled YOUR SCRIPT (fetch the skipped or remaining pages) or TOOL (the responses themselves are inconsistent), and each anomaly names the pages it was seen on. When a TOOL line is present the digest says that running the same calls again will not change it, and `statePersists` lets the runtime say whether variables survive between scripts (SPEC §3.2, v0.2).
- `spec/fixtures-attributed.json` with 13 golden cases, 10 of them checked against the paper's `guard_attr.py` by `spec/reference/compare_attributed.py`.

- Failed calls (thrown, rejected, or MCP `isError`) are counted per page and reported in the digest. The `has_more` line is no longer shown when the script did request the next page and that call failed.
- A digest rendered before calls settle reports how many were still running. `guard.settled()` waits for them.
- `guard.fork()` creates an independent guard with the same schemas, for one guard per agent run.
- `guardMcpTools` inspects MCP `structuredContent` (or a single JSON text block), counts `isError` results as failures, keeps one guard per MCP session (`digestFor`, `guardFor`, `endSession`), and passes undeclared tools through instead of removing them.
- `filterValues` on a tool schema lists filter values that are safe to show verbatim in the call label, and `labelValue()` exposes the rule.
- Recorded calls for `qfl check` and the golden fixtures may be `{tool, args, error: true}`.

### Changed

- Guard notes are fixed texts rendered verbatim (`guard note: an item was not a mapping`) instead of opaque hashes, since they never contain tool text.

### Release

- Pushing a `vX.Y.Z` tag runs a release workflow that builds and tests the package and publishes a GitHub release with the npm tarball, `SHA256SUMS` and a build provenance attestation, with notes from this changelog. See `docs/RELEASING.md`.
- A separate, manually started workflow publishes `@qfl/core` to npm with provenance, behind an `npm-publish` environment that the maintainer approves. Pushing a tag no longer publishes to npm.
- The npm package now includes the README, license and changelog, and its metadata links to the repository directory.
- The README, getting-started guide and library guide install from the GitHub release tarball, say that `@qfl/core` is not on npm yet, and show how to verify a download.
- `engines.node` is now `>=20`, matching what CI tests.

### Documentation

- Reframed the project documentation around runtime integrity signals for tool-calling agents.
- Added practical getting-started, integration, and architecture guides.
- Redesigned the README and workflow illustration for a product-quality first impression.
- New QFL logo (light and dark) and a hero illustration of a quiet fault: a script that skips a page and reads a renamed field still exits 0, and the attributed digest shows which line is the script's and which is the tool's.
- Rewrote the README around what QFL does, how to add it to a code-mode runtime or an MCP server, and the paper's results, with links to every document.
- Added `docs/BENCHMARKS.md`, collecting every result in one place: the paper's tables, the conformance and corpus suites, the real-API and MCP-Atlas evaluations, injection safety, and overhead per call and digest size.
- Added `docs/GUIDE.md`, a guide to using `@qfl/core` as a library, with recipes and an API reference.
- Added `npm run bench` (`ts/eval/benchmark.ts`), which measures detection by fault type, overhead per call and digest size, and writes `ts/eval/benchmark-results.json`.

## 0.1.0 — 2026-12-10

Development version. It was never tagged or published.

### Added

- `DigestGuard` for observing schema-declared tool responses.
- Injection-safe execution digest rendering.
- MCP-style handler adapter and `qfl check` replay CLI.
- Golden format fixtures, paper corpus checks, and seeded-fault evaluation suites.

[Unreleased]: https://github.com/shubhamcodess/qfl/compare/v1.0.3...HEAD
[1.0.3]: https://github.com/shubhamcodess/qfl/releases/tag/v1.0.3
[1.0.2]: https://github.com/shubhamcodess/qfl/releases/tag/v1.0.2
[1.0.1]: https://github.com/shubhamcodess/qfl/releases/tag/v1.0.1
[1.0.0]: https://github.com/shubhamcodess/qfl/releases/tag/v1.0.0
