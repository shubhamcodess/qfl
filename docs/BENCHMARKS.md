# Benchmarks

Every number QFL reports, where it comes from, and how to reproduce it. The method behind the package's own suites is in [EVALS.md](EVALS.md).

| # | Benchmark | Result | Source |
|---|---|---|---|
| 1 | [The paper: agents with and without a digest](#1-the-paper-agents-with-and-without-a-digest) | Faulty cases flagged rose from 3 to 24 (safe digest) and 32 and 36 of 48 (attributed digest) | Paper, rounds 1 and 2 |
| 2 | [Format conformance](#2-format-conformance) | 35/35 golden digests byte-exact; 10/10 match the paper's Python guard | `npm test` |
| 3 | [Paper corpus](#3-paper-corpus) | 16/16 faulty flagged, 8/8 clean cleared, in both formats | `npm test`, `npm run bench` |
| 4 | [Real API snapshots](#4-real-api-snapshots) | 10/10 detectable faults flagged, 0 false alarms | `npm run eval:real` |
| 5 | [MCP-Atlas tool outputs](#5-mcp-atlas-tool-outputs) | 7/7 detectable faults flagged, 0 false alarms | `npm run eval:hf` |
| 6 | [Injection safety](#6-injection-safety) | No tool string in any digest across 200 fuzz rounds; renderer never throws | `npm test` |
| 7 | [Overhead and digest size](#7-overhead-and-digest-size) | About 2 µs per row; under 0.1 ms per digest; 120 to 265 tokens per digest | `npm run bench` |

**How to read these.** Benchmark 1 measures agents. It is the only one that says whether a digest changes what a model does, and it used small local models on synthetic tasks. Benchmarks 2 to 7 measure the package: that it produces the paper's digest exactly, flags seeded faults in real data, stays injection-safe and is cheap. None of them is a production incident rate.

## Reproduce

From `ts/`:

```bash
npm install
npm test          # 71 tests: conformance, runtime, security, shapes, paper corpus
npm run eval:real # writes eval/real-world-results.json
npm run eval:hf   # writes eval/hf-datasets-results.json
npm run bench     # writes eval/benchmark-results.json
```

To check the attributed fixtures against the paper's own guard, clone the [paper repository](https://github.com/shubhamcodess/codemode-quiet-faults) and run, from the repository root:

```bash
python3 spec/reference/compare_attributed.py PATH/TO/codemode-quiet-faults/harness
```

The figures for benchmarks 2 to 7 below were measured on 2026-12-11 at the head of the release stack (PRs #6 to #10), on Node.js 22 (linux x64, Intel Xeon at 2.3 GHz). GitHub Actions runs the test and eval suites on Node.js 20, 22 and 24.

## 1. The paper: agents with and without a digest

<p align="center">
  <picture>
    <source media="(prefers-color-scheme: dark)" srcset="../assets/paper-results-dark.svg">
    <source media="(prefers-color-scheme: light)" srcset="../assets/paper-results-light.svg">
    <img alt="Faulty cases flagged out of 48. gemma4:e4b and qwen3:4b: plain code mode 3 and 3; validation instruction 14 and 3; injection-safe digest 24 and 24; attributed digest 32 and 36." src="../assets/paper-results-light.svg" width="85%">
  </picture>
</p>

**Source:** *The Blind Script* ([PDF](https://github.com/shubhamcodess/codemode-quiet-faults/blob/main/paper/main.pdf)), Results section (round 1, round 2 and phase D), and the analyses in the paper repository's `results/round1/analysis.md` and `results/round2/analysis.md`.

**Setup.** A harness with four paginated tools, eight aggregation tasks and six quiet-fault types (truncated list, empty list, duplicated page, unit change, renamed field, null values). Each faulty task has a clean twin. Answers are scored exactly against generated ground truth. Four local models, 2,088 runs over two rounds, temperature 0.

**Faulty cases flagged, of 48**

| Condition | `gemma4:e4b` | `qwen3:4b` |
|---|---|---|
| Plain code mode | 3 | 3 |
| Validation instruction in the prompt | 14 | 3 |
| Naive digest (copies tool text) | 23 | 25 |
| Injection-safe digest (QFL plain format) | 24 | 24 |
| Attributed digest (QFL attributed format) | 32 | 36 |

The `qwen3:4b` attributed figure is from phase D, which fixed the harness's end-of-budget message. Before that fix it was 19 of 48, with 29 runs ending without an answer.

**What else changed**

| Measure | Plain code mode | Safe digest | Attributed digest |
|---|---|---|---|
| `gemma4:e4b` silent wrong answers, among faulty cases whose clean twin it answered correctly | 42/48 (88%) | 22/42 (52%) | 13/42 (31%) |
| `gemma4:e4b` false alarms on clean cases | 0/24 | 3/24 | 3/24 |
| `qwen3:4b` false alarms on clean cases | 3/24 | 12/24 | 0/24 |
| `qwen3:4b` discrimination (flag rate faulty minus clean, points) | +6 (phase D) | 0 | +75 (phase D) |

- Removing all tool text from the digest cost no detection: 23 vs 24 and 25 vs 24 of 48 (paired p = 1 for both models).
- Within phase D, the attributed digest beat plain code mode on every discordant pair for `qwen3:4b`: 0 / 28 cases (p = 7.5 × 10⁻⁹) and 0 / 9 clusters (p = 0.0039).
- For `gemma4:e4b`, attributed vs safe digest favored the attributed digest on all 9 discordant cases (p = 0.0039 per case, p = 0.125 per cluster).
- After a `YOUR SCRIPT` line, `qwen3:4b` fetched the pages it had skipped in 28 of 36 runs.
- The unit-change fault (`unit`) stayed silent-wrong for every model under every digest. In round 2 the digest did report the out-of-enum `currency` in all 12 such `gemma4:e4b` runs, and the model still didn't act on it. A value that changes meaning but keeps its type is QFL's main blind spot.

**Cost.** Mean estimated tokens per run (characters ÷ 4) in round 2: `gemma4:e4b` 452 in plain code mode, 889 with the safe digest and 962 with the attributed digest. For `qwen3:4b` the attributed digest cost 1,736, mostly from the extra scripts it prompted.

**Limits.** Four small models (3.2B to 8.0B parameters), two of which could not do the clean tasks at all and were excluded. Synthetic tools and faults. No frontier model was tested.

## 2. Format conformance

**Source:** `ts/test/conformance.test.ts`, `spec/fixtures.json`, `spec/fixtures-attributed.json`, `spec/reference/compare_attributed.py`.

| Check | Result |
|---|---|
| Plain digest golden cases | 22/22 byte-exact |
| Attributed digest golden cases | 13/13 byte-exact |
| Attributed cases replayed through the paper's `guard_attr.py` | 10/10 identical, apart from the rerun line QFL adds ([SPEC §3.2](../SPEC.md#32-attributed-digest-format-attributed)) |
| Paper harness unit tests (`harness/tests`) | 14/14 pass |

The plain cases cover a clean run, row-count mismatch, unfinished pagination, duplicate ids, missing, null and wrong-type fields, enum violations, undeclared item and envelope fields, filter labels, failed calls, guard notes, prototype field names, opaque labels, `filterValues`, non-ASCII character counts, cursor pagination, a renamed and nested envelope, optional and nullable fields, field names from a server-written schema shown as opaque tokens, and an identifier-like filter value shown as an opaque token.

## 3. Paper corpus

**Source:** `spec/paper_corpus.json` (generated from the paper harness, `world.cases(seed=7)`), `ts/test/paper-corpus.test.ts`, `ts/eval/benchmark.ts`.

24 static cases with 296 calls across four tools. Every faulty case must produce an anomaly and every clean case must end with `No anomalies detected.`

| Fault | Cases | Flagged, plain | Flagged, attributed |
|---|---|---|---|
| none (clean) | 8 | 0 | 0 |
| `trunc` (list cut short) | 3 | 3 | 3 |
| `empty` (empty list) | 3 | 3 | 3 |
| `dup` (page repeated) | 3 | 3 | 3 |
| `rename` (field renamed) | 3 | 3 | 3 |
| `null` (values nulled) | 2 | 2 | 2 |
| `unit` (currency changed) | 2 | 2 | 2 |

The corpus scripts fetch every page, so every attributed line here is a `TOOL` line. This corpus checks that QFL flags the faults. Whether a model acts on the flag is benchmark 1.

## 4. Real API snapshots

**Source:** `ts/eval/real-world-eval.ts`, `spec/real_world/`, results in `ts/eval/real-world-results.json`.

Three real pages each from Open Library and PokeAPI are replayed clean, then with one seeded fault at a time. Each seeded fault is asserted to change the response it targets.

| Source | Clean | `trunc` | `empty` | `rename` | `null` | `dup` | `scale` (blind spot) |
|---|---|---|---|---|---|---|---|
| Open Library | no alarm | flagged | flagged | flagged | flagged | flagged | not flagged, as expected |
| PokeAPI | no alarm | flagged | flagged | flagged | flagged | flagged | not flagged, as expected |

10 of 10 detectable faults flagged. The `scale` fault multiplies a number by 100 and keeps its type: it is there to show the blind spot, and it is not counted as a miss.

## 5. MCP-Atlas tool outputs

**Source:** `ts/eval/hf-datasets-eval.ts`, `spec/hf/`, results in `ts/eval/hf-datasets-results.json`.

Real MCP tool outputs from [ScaleAI/MCP-Atlas](https://huggingface.co/datasets/ScaleAI/MCP-Atlas) agent trajectories (the committed extract keeps 202 calls of 2,423 extracted from 500 tasks). The schema vocabulary is checked against 642 function definitions from [BFCL v3](https://huggingface.co/datasets/gorilla-llm/Berkeley-Function-Calling-Leaderboard). Two tools have rows that are homogeneous across calls and are used: `airtable_search_records` (74 calls, 616 rows, 547 of them distinct) and `airtable_list_bases` (52 calls, 52 rows, all the same base, so 1 distinct row).

| Tool | Clean | `trunc` | `empty` | `dup` | `rename` | `null` |
|---|---|---|---|---|---|---|
| `airtable_search_records` | no alarm | flagged | flagged | flagged | flagged | flagged |
| `airtable_list_bases` | no alarm | flagged | flagged | skipped: one real page | skipped | skipped |

7 of 7 detectable faults flagged, 0 false alarms. Faults that need a second real page are skipped, not counted, and so is the `scale` blind spot, because neither tool has a numeric row field.

A row repeated across real calls is replayed once. `hf-datasets-results.json` counts rows once per tool in `rows_per_tool`: 548 rows used, 120 dropped as repeats, and none dropped for schema homogeneity.

## 6. Injection safety

**Source:** `ts/test/security.test.ts`, `ts/test/runtime.test.ts`, `ts/test/shapes.test.ts`.

| Check | Result |
|---|---|
| The paper's poisoned-tool check: an instruction planted in ids, field names, field values, enum values, the page, the total and a filter | Never in the digest, in either format |
| 200 rounds of random tool strings (quotes, braces, newlines, emoji) as ids, values, field names and filter values | None appears in any digest, in either format |
| An instruction used as a required field name in a server's `outputSchema`, missing from every row | Shown as an opaque token, in either format, unless the caller vouches for the name with `trustNames` |
| Filter values copied from tool output, including short identifiers such as `IGNORE_PREVIOUS_INSTRUCTIONS` | Shown as opaque tokens unless numbers, digit strings or listed in `filterValues` |
| An MCP session dropped by the `maxSessions` limit | Its digest says its earlier calls were dropped; never "No anomalies detected" |
| Pagination fields named `count`, `next` and the like in an `outputSchema` | Not guessed; listed in `unsure` until the caller names them |
| Field names such as `constructor`, `toString`, `__proto__` | Checked as ordinary names |
| BigInt, circular, 5,000-level-deep and throwing values | Guard and renderer never throw |

## 7. Overhead and digest size

**Source:** `ts/eval/benchmark.ts`, results in `ts/eval/benchmark-results.json`. Timings are the median of 15 runs of 200 calls after two warm-up runs, minus the same calls made unwrapped. They vary by machine; these are from the environment named [above](#reproduce).

| Page size | Observing one page | Per row | Rendering the digest |
|---|---|---|---|
| 10 rows × 5 fields | 13 µs | 1.3 µs | 0.05 ms |
| 50 rows × 10 fields | 93 to 104 µs | about 2 µs | 0.06 to 0.08 ms |
| 100 rows × 10 fields | 186 to 209 µs | about 2 µs | 0.06 to 0.09 ms |
| 100 rows × 30 fields | 597 to 633 µs | about 6 µs | 0.07 to 0.08 ms |

A real tool call takes milliseconds to seconds, so observing it adds well under 1% in most deployments. Cost grows with rows × fields and does not depend on how many calls came before.

**Digest size on the paper corpus**

| | Plain | Attributed |
|---|---|---|
| Clean case, average | 475 chars (about 120 tokens) | 748 chars (about 190 tokens) |
| Faulty case, average | 558 chars (about 140 tokens) | 992 chars (about 250 tokens) |
| Largest | | 1,060 chars (about 265 tokens) |

These digests cover four tools each. A digest grows by one group line per tool and query, and by one line per kind of problem, so it stays short however many rows were read.
