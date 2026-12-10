# Evals

Every number in the README comes from a command in this repository. Results are
written to JSON next to each eval.

## 1. Format conformance -- `ts/test/conformance.test.ts`

11 golden cases in `spec/fixtures.json`, one per anomaly type (clean, row-count
mismatch, unfetched page, duplicate ids, missing / null / wrong-type fields,
enum violation, undeclared item field, undeclared envelope field, filter label).
Each case is a schema plus a sequence of calls with canned responses; the
implementation must render the exact expected digest.

## 2. Paper corpus -- `ts/test/paper-corpus.test.ts`

The 24 cases from the paper (8 clean, 16 faulty) as static data
(`spec/paper_corpus.json`, 296 calls). The guard must flag all 16 faulty cases
and clear all 8 clean ones.

## 3. Real-world eval -- `ts/eval/real-world-eval.ts`

Snapshots of real paginated API responses (Open Library, PokeAPI; three pages
each) replayed with six seeded quiet faults. Every fault is asserted to change
the response it targets. A schema-consistent value change (`scale`) is expected
to be *undetected* and is asserted as such rather than counted as a success.

## 4. HuggingFace-backed eval -- `ts/eval/hf-datasets-eval.ts`

- **Responses:** real MCP tool outputs from
  [ScaleAI/MCP-Atlas](https://huggingface.co/datasets/ScaleAI/MCP-Atlas),
  extracted from agent trajectories (2,423 calls, 106 tools; a trimmed extract is
  committed).
- **Schema vocabulary:** checked against the type names declared by 642 real
  function definitions in
  [BFCL v3](https://huggingface.co/datasets/gorilla-llm/Berkeley-Function-Calling-Leaderboard).
- **Scope:** the tools whose real rows are homogeneous across calls (Airtable
  search records: 616 rows; list bases: 52 rows). Other sampled APIs return
  per-row optional fields, which the guard correctly flags -- making them
  unsuitable as a clean baseline, so they are excluded rather than massaged.

## Honest caveats

- Faults are **seeded into real data**; the data is real, the faults are not.
  Phrase results as "real tool outputs with seeded quiet faults".
- Tools with a single page or no numeric field skip faults that cannot apply.
- The paper's models were small (3.2B-8.0B), run locally, on synthetic data.
