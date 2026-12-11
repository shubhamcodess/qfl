# Security policy

qfl is designed to make one agent boundary safer: the summary of tool results that reaches a model. It is not a complete security boundary for an agent system.

## Supported versions

| Version | Support status |
|---|---|
| `1.0.x` | Supported |
| Earlier versions | Unsupported |

## Getting qfl safely

The only official package is [`@shubhamcodess/qfl` on npm](https://www.npmjs.com/package/@shubhamcodess/qfl), published with a provenance statement by this repository's [npm workflow](.github/workflows/npm-publish.yml). The same tarball is attached to each [GitHub release](https://github.com/shubhamcodess/qfl/releases) with a SHA-256 checksum and a signed build provenance attestation. The unscoped `qfl` and anything under the `@qfl` scope on npm don't belong to this project. Check an npm install with `npm audit signatures`, or a download with `gh attestation verify qfl-<version>.tgz --repo shubhamcodess/qfl`; see [docs/RELEASING.md](docs/RELEASING.md#verifying-a-release).

## Report a vulnerability privately

Please do **not** open a public issue for a suspected vulnerability.

- Open a [private GitHub Security Advisory](https://github.com/shubhamcodess/qfl/security/advisories/new), or
- email the maintainer using the address listed on the [@shubhamcodess GitHub profile](https://github.com/shubhamcodess).

Please include a clear reproduction, impact assessment, affected version, and any suggested mitigation. We aim to acknowledge reports within 72 hours and provide a fix or mitigation plan within 14 days.

## Security properties qfl provides

qfl's digest renderer follows a deliberately narrow safety model:

- It does **not** render raw tool-supplied strings into the digest.
- Tool-provided names and values are represented as `<opaque #hash, N chars>`.
- Names that appear plainly in field-level messages come from the consumer's declared schema, not the tool response.
- Guard inspection failures are converted to safe notes; they are not thrown from qfl into the wrapped tool path.
- The output format and opaque encoding are pinned by [SPEC.md](SPEC.md) and golden fixtures.

## Boundaries qfl does not provide

qfl cannot:

- verify that schema-compliant values are factually correct;
- authenticate a tool, user, or MCP server;
- enforce authorization or tenant isolation;
- sanitize or sandbox tool execution;
- replace TLS, secrets management, input validation, rate limits, audit logging, or domain-specific validation.

Use qfl as one complementary control in a defense-in-depth agent system. See [docs/ARCHITECTURE.md](docs/ARCHITECTURE.md) and [SPEC.md](SPEC.md#6-known-limits) for implementation and detection boundaries.

## Disclosure process

After receiving a valid report, the project will investigate privately, coordinate a remedy where practical, and publish release notes or an advisory when users need to take action. Please allow reasonable time for remediation before public disclosure.
