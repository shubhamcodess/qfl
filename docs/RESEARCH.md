# Research

`qfl` is the engineering artifact of the paper:

> **The Blind Script: Quiet Tool Faults in Code-Mode Agents and an Injection-Safe Execution Digest**
> Shubham Prakash, Independent Researcher, 2026
> Paper repository: <https://github.com/shubhamcodess/codemode-quiet-faults> (`paper/main.pdf`)

## The problem the paper identifies

Code-writing agents call tools from a script and only see what the script
prints. When a tool fails *quietly* -- truncated or empty lists, duplicated
pages, unit changes, renamed fields, null values -- the agent gets no error, and
in the paper's experiments the two capable small models gave a confident wrong
answer on **88-90%** of faulty twins of tasks they had answered correctly, while
flagging only **3 of 48** faulty cases.

## The mechanism

An **execution digest** derived by the runtime from the tools' declared output
schemas and pagination envelope, appended to the script's output. A naive digest
copies attacker-chosen text into the model's context (a new injection channel).
The **injection-safe** variant reports the same anomalies using only schema
names, integers, page numbers and hashes, raising detection to **24/48** for
both models; the **attributed** variant, which separates under-reading by the
agent from tool-side inconsistency, reached **32/48** and **36/48**.

## How qfl maps to it

| paper | qfl |
|---|---|
| schema-derived checks | `DigestGuard` (`ts/src/guard.ts`) |
| injection-safe rendering | `renderDigest` + `opaque` (`ts/src/render.ts`) |
| declared output schemas | `ToolSchema` (`ts/src/schema.ts`) |
| digest as a format | `SPEC.md` + `spec/fixtures.json` |
| fault corpus | `spec/paper_corpus.json` (24 cases) + `ts/eval/` evals |

## Limits

The paper tested four small local models, on synthetic data and faults; no
frontier model was tested. A value that satisfies the declared schema remains
invisible to any schema-derived check. `qfl` is a complementary control, not a
sandbox and not a substitute for value-level validation.

## Citing

Use `CITATION.cff`. If you use `qfl` in academic work, please cite the paper.
