# Security Policy

## Supported versions

| Version | Supported |
|---|---|
| 0.1.x   | yes       |

## Reporting a vulnerability

Please **do not** open a public issue. Report privately via
[GitHub Security Advisories](https://github.com/shubhamcodess/qfl/security/advisories/new)
or email the maintainer (address on the [@shubhamcodess](https://github.com/shubhamcodess) profile).
You can expect an acknowledgement within 72 hours and a fix or mitigation plan
within 14 days.

## Threat model

`qfl` exists to keep tool output from injecting into an agent's context, so its
own output must be safe by construction:

- The digest never includes raw tool-supplied text. Undeclared names and values
  are rendered as `<opaque #hash, N chars>`.
- Field names that do appear verbatim come from the *client's* schema
  declaration, not from the tool response.
- The guard never throws into the caller's tool path; failures are recorded as
  notes in the digest.

Known limits (see `SPEC.md` §6):

- A value that satisfies the declared schema (a plausible number of the right
  type) is invisible to the guard.
- The digest reports response consistency, not upstream truth.

`qfl` is a complementary control: it does not sandbox tool execution and does
not replace authentication, TLS or input validation on the MCP server side.
