# Research provenance

qfl is the engineering artifact accompanying:

> **The Blind Script: Quiet Tool Faults in Code-Mode Agents and an Injection-Safe Execution Digest**
> Shubham Prakash · Independent Researcher · 2026

The paper source and PDF live in the [companion repository](https://github.com/shubhamcodess/codemode-quiet-faults).

## The research question

Code-writing agents often interact with tools through a script. The model sees selected print output, not every structural detail returned by a tool. A response can therefore be syntactically successful but operationally misleading: a list is empty or truncated, a page repeats, a field disappears, a value becomes `null`, or units change without an exception.

The paper calls these **quiet tool faults**: faults that leave the script runnable while corrupting the evidence available for an answer.

## The proposed mechanism

The paper evaluates an **execution digest**: a runtime-generated summary of response consistency derived from the tools' declared schemas and pagination metadata. The digest is appended to the agent-visible result after execution.

A naive digest can create another prompt-injection channel by copying attacker-controlled response content into model context. qfl implements the paper's **injection-safe** form: it reports schema names, counts, page numbers, and opaque hashes instead of raw tool-supplied text.

## Reported research findings

In the paper's synthetic faulty-task twins, the two capable small models gave a confident incorrect answer on 88–90% of faulty cases they had otherwise answered correctly, and flagged only 3 of 48 faulty cases without a digest. The injection-safe digest increased detection to 24 of 48 cases for both models. An attributed variant—which distinguishes agent under-reading from tool-side inconsistency—reached 32 of 48 and 36 of 48 cases. qfl implements it as `renderDigest(stats, { format: "attributed" })` (SPEC §3.2), with the two changes the paper's discussion asks for: it says that rerunning cannot repair a TOOL anomaly, and it can say whether state persists between scripts.

These results motivate the mechanism; they are not claims about frontier models or deployed production systems.

## Paper-to-package mapping

| Research concept | qfl implementation |
|---|---|
| Schema-derived response checks | `DigestGuard` in `ts/src/guard.ts` |
| Injection-safe rendering | `renderDigest` in `ts/src/render.ts` and `opaque` in `ts/src/opaque.ts` |
| Attributed digest (YOUR SCRIPT vs TOOL) | `renderDigest(stats, { format: "attributed" })` in `ts/src/render.ts`, checked against the paper's `guard_attr.py` by `spec/reference/compare_attributed.py` |
| Tools as the model calls them over MCP | `guardMcpTools` in `ts/src/mcp.ts` |
| Schemas the tools already publish | `fromJsonSchema` and `schemasFromMcpTools` in `ts/src/jsonschema.ts` |
| Declared output contract | `ToolSchema` in `ts/src/schema.ts` |
| Stable, compatible digest text | [SPEC.md](../SPEC.md) and `spec/fixtures.json` |
| Static fault corpus and replay evaluations | `spec/paper_corpus.json` and `ts/eval/`, with every result in [Benchmarks](BENCHMARKS.md) |

## Limits of the evidence

- The paper uses four local models in the 3.2B–8.0B range, synthetic tasks, and injected faults.
- qfl detects response inconsistency against a declaration; it does not know whether a schema-compliant value is true.
- An injection-safe digest is a defense-in-depth measure, not a replacement for safe tool design and authorization.

Read [Benchmarks](BENCHMARKS.md) for the paper's tables next to the package's own results, [Evaluation methodology](EVALS.md) for how the checks run, or see [CITATION.cff](../CITATION.cff) for citation metadata.
