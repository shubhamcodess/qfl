# Evaluation methodology

This page explains how qfl is evaluated. For the numbers themselves, in one place, read [Benchmarks](BENCHMARKS.md).

qfl's claims are intentionally scoped to reproducible repository commands. The suites evaluate whether the guard detects **seeded, schema-detectable faults** in fixed inputs; they do not measure production incident rates or establish that every tool response is correct.

## Run the suite

From `ts/`:

```bash
npm test          # build + format fixtures + paper corpus
npm run eval:real # real API snapshots with seeded faults
npm run eval:hf   # Hugging Face-backed recordings with seeded faults
npm run bench     # detection by fault type, overhead per call and digest size
```

The evaluation and benchmark commands write JSON results alongside their sources:

- `ts/eval/real-world-results.json`
- `ts/eval/hf-datasets-results.json`
- `ts/eval/benchmark-results.json`

GitHub Actions runs the suite on Node.js 20, 22, and 24 and uploads those files as artifacts.

## 1. Format conformance

**Source:** `ts/test/conformance.test.ts` (runtime behaviour: `ts/test/runtime.test.ts`; injection safety: `ts/test/security.test.ts`; response shapes and JSON Schema import: `ts/test/shapes.test.ts`)
**Data:** `spec/fixtures.json`

Twenty-two golden cases pin the plain execution-digest format byte-for-byte. They cover a clean run plus row-count mismatch, unfinished pagination, duplicate IDs, missing fields, null fields, wrong types, enum violations, undeclared item fields, undeclared envelope fields, filter labels, a failed call, a guard note, field names that collide with `Object.prototype`, an opaque filter label, declared `filterValues`, opaque character counts for non-ASCII text, cursor pagination, a renamed and nested envelope, optional and nullable fields, field names from a server-written schema shown as opaque tokens, and an identifier-like filter value shown as an opaque token.

Thirteen more in `spec/fixtures-attributed.json` pin the attributed format. Ten of them are also checked against the paper's own `guard_attr.py` with `spec/reference/compare_attributed.py`; they match byte-for-byte apart from the rerun line qfl adds (SPEC §3.2).

The security suite ports the paper's poisoned-tool check, runs 200 rounds of random tool strings (quotes, braces, newlines, emoji) and requires that none appears in the digest, and feeds BigInt, circular, 5,000-level-deep and throwing values to make sure the guard and renderer never raise.

This suite protects output compatibility. A behavior or wording change is not complete until its expected fixture and [SPEC.md](../SPEC.md) change together.

## 2. Paper corpus

**Source:** `ts/test/paper-corpus.test.ts`
**Data:** `spec/paper_corpus.json`

The corpus contains 24 static cases from the companion research harness: 8 clean and 16 faulty, comprising 296 calls. The test requires every faulty case to produce an anomaly and every clean case to finish with `No anomalies detected.`

## 3. Real-world API snapshots

**Source:** `ts/eval/real-world-eval.ts`
**Data:** `spec/real_world/`

This suite replays snapshots from Open Library and PokeAPI, with three pages per selected endpoint. It then injects six controlled quiet-fault types. Each injected fault is asserted to change the response it targets.

A schema-consistent value change (`scale`) is deliberately expected to remain undetected. That result is a boundary demonstration, not a failure hidden from the score.

## 4. Hugging Face-backed recordings

**Source:** `ts/eval/hf-datasets-eval.ts`
**Data:** `spec/hf/`

The suite uses a committed extract of real MCP tool outputs from [ScaleAI/MCP-Atlas](https://huggingface.co/datasets/ScaleAI/MCP-Atlas), sourced from agent trajectories: 2,423 calls across 106 tools in the underlying extract. Its schema vocabulary is checked against type names declared by 642 function definitions in [BFCL v3](https://huggingface.co/datasets/gorilla-llm/Berkeley-Function-Calling-Leaderboard).

The evaluation scope is limited to outputs with homogeneous rows across calls: Airtable search records (616 rows) and list-bases results (52 rows). Other sampled APIs contain genuinely optional per-row fields, which the guard correctly flags under a strict schema and are therefore excluded from the clean baseline rather than normalized away.

## How to state results accurately

Use language such as:

> “On fixed snapshots of real tool outputs with seeded quiet faults, qfl flagged the schema-detectable cases in this repository's evaluation suite.”

Avoid claims such as:

- “qfl catches all tool failures.”
- “qfl prevents hallucinations.”
- “The results are production accuracy or incident-rate measurements.”
- “A clean digest proves the underlying data is true.”

## Limitations

- Seeded faults are controlled perturbations; the source data is real, but the faults are not observed production failures.
- Tools with a single page or no numeric field cannot exercise every fault type.
- The companion paper evaluated four small local models (3.2B–8.0B) on synthetic tasks and faults; it did not evaluate frontier models.
- Schema-compliant but semantically wrong values are outside qfl's detection model.

For the results of every suite, read [Benchmarks](BENCHMARKS.md). For the mapping between the research artifact and this package, read [Research notes](RESEARCH.md).
