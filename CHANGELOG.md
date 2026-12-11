# Changelog

All notable changes to qfl are documented here. This project follows [Semantic Versioning](https://semver.org/).

## [Unreleased]

### Fixed

- Promise-returning handlers are now observed when they settle. Previously an async tool was recorded as an empty response and the digest reported no anomalies, even for a truncated listing.
- Wrapped handlers now receive every argument, not only the first. MCP handlers get their `extra` (session id, auth info, abort signal) again.
- Guard notes are now reported for every group, not only for groups with no inspected response.

### Added

- Failed calls (thrown, rejected, or MCP `isError`) are counted per page and reported in the digest. The `has_more` line is no longer shown when the script did request the next page and that call failed.
- A digest rendered before calls settle reports how many were still running. `guard.settled()` waits for them.
- `guard.fork()` creates an independent guard with the same schemas, for one guard per agent run.
- `guardMcpTools` inspects MCP `structuredContent` (or a single JSON text block), counts `isError` results as failures, keeps one guard per MCP session (`digestFor`, `guardFor`, `endSession`), and passes undeclared tools through instead of removing them.
- Recorded calls for `qfl check` and the golden fixtures may be `{tool, args, error: true}`.

### Changed

- Guard notes are fixed texts rendered verbatim (`guard note: an item was not a mapping`) instead of opaque hashes, since they never contain tool text.

### Documentation

- Reframed the project documentation around runtime integrity signals for tool-calling agents.
- Added practical getting-started, integration, and architecture guides.
- Redesigned the README and workflow illustration for a product-quality first impression.

## [0.1.0] — 2026-12-10

### Added

- `DigestGuard` for observing schema-declared tool responses.
- Injection-safe execution digest rendering.
- MCP-style handler adapter and `qfl check` replay CLI.
- Golden format fixtures, paper corpus checks, and seeded-fault evaluation suites.

[Unreleased]: https://github.com/shubhamcodess/qfl/compare/v0.1.0...HEAD
[0.1.0]: https://github.com/shubhamcodess/qfl/releases/tag/v0.1.0
