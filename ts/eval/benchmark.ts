/**
 * Benchmarks for docs/BENCHMARKS.md.
 *
 *   npm run bench
 *
 * 1. Paper corpus by fault type: each of the 24 cases from the paper harness,
 *    rendered in both digest formats. Reports which cases each format flags.
 * 2. Overhead: the cost of observing a call and of rendering a digest, against
 *    calling the same handler unwrapped. Timings depend on the machine, so the
 *    results file records the Node version and platform.
 * 3. Digest size: characters and an estimated token count (characters / 4, the
 *    estimate the paper uses) for clean and faulty runs.
 *
 * Writes ts/eval/benchmark-results.json. Uses only the public API in dist/.
 */
import { readFileSync, writeFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { dirname, resolve } from "node:path";
import { performance } from "node:perf_hooks";
import os from "node:os";
import { DigestGuard, renderDigest } from "../dist/index.js";

const here = dirname(fileURLToPath(import.meta.url));

interface Call { tool: string; args: Record<string, unknown>; response: unknown }
interface Case { id: string; faulty: boolean; fault: { type: string } | null; calls: Call[] }
interface Corpus { source: string; schemas: Record<string, never>; cases: Case[] }

const corpus: Corpus = JSON.parse(readFileSync(resolve(here, "../../spec/paper_corpus.json"), "utf8"));

function replay(c: Case): DigestGuard {
  const guard = new DigestGuard(corpus.schemas);
  const queues = new Map<string, Call[]>();
  for (const call of c.calls) {
    if (!queues.has(call.tool)) queues.set(call.tool, []);
    queues.get(call.tool)!.push(call);
  }
  const handlers: Record<string, (...a: unknown[]) => unknown> = {};
  for (const [tool, q] of queues) handlers[tool] = () => q.shift()!.response;
  const wrapped = guard.wrap(handlers);
  for (const call of c.calls) wrapped[call.tool](call.args);
  return guard;
}

const CLEAN_END = "No anomalies detected.";

// 1. Paper corpus by fault type, both formats.
type Row = { cases: number; plain: number; attributed: number; yourScript: number; tool: number };
const byFault: Record<string, Row> = {};
const sizes: { faulty: boolean; plain: number; attributed: number }[] = [];
for (const c of corpus.cases) {
  const kind = c.fault?.type ?? "clean";
  const guard = replay(c);
  const plain = renderDigest(guard.stats);
  const attr = renderDigest(guard.stats, { format: "attributed", statePersists: false });
  const row = (byFault[kind] ??= { cases: 0, plain: 0, attributed: 0, yourScript: 0, tool: 0 });
  row.cases++;
  if (!plain.endsWith(CLEAN_END)) row.plain++;
  if (!attr.endsWith(CLEAN_END)) row.attributed++;
  if (attr.includes("! YOUR SCRIPT")) row.yourScript++;
  if (attr.includes("! TOOL")) row.tool++;
  sizes.push({ faulty: c.faulty, plain: plain.length, attributed: attr.length });
}

// 2. Overhead on synthetic pages.
function makePage(page: number, rows: number, fields: number) {
  const items = [];
  for (let i = 0; i < rows; i++) {
    const row: Record<string, unknown> = { id: `r${page}-${i}`, status: i % 2 ? "open" : "closed" };
    for (let f = 0; f < fields - 2; f++) row[`f${f}`] = f % 2 ? i * f : `v${f}`;
    items.push(row);
  }
  return { items, page, has_more: true, total_count: 1_000_000 };
}

function schemaFor(fields: number) {
  const f: Record<string, unknown> = {
    id: { type: "str" },
    status: { type: "str", enum: ["open", "closed"] },
  };
  for (let i = 0; i < fields - 2; i++) f[`f${i}`] = { type: i % 2 ? "int" : "str" };
  return { list: { id: "id", filters: ["q"], fields: f } };
}

function median(xs: number[]): number {
  const s = [...xs].sort((a, b) => a - b);
  return s[Math.floor(s.length / 2)];
}

/** Microseconds per call: wrapped minus unwrapped, median of `reps` runs of `calls` calls. */
function overhead(rows: number, fields: number, calls = 200, reps = 15) {
  const pages = Array.from({ length: calls }, (_, i) => makePage(i + 1, rows, fields));
  const raw = (args?: Record<string, unknown>) => pages[(args!.page as number) - 1];
  const baseline: number[] = [], wrappedT: number[] = [], renderT: number[] = [];
  let digestChars = 0;
  for (let r = 0; r < reps + 2; r++) {
    let t = performance.now();
    for (let i = 0; i < calls; i++) raw({ q: "x", page: i + 1 });
    const b = performance.now() - t;

    const guard = new DigestGuard(schemaFor(fields));
    const { list } = guard.wrap({ list: raw });
    t = performance.now();
    for (let i = 0; i < calls; i++) list({ q: "x", page: i + 1 });
    const w = performance.now() - t;

    t = performance.now();
    const d = renderDigest(guard.stats, { format: "attributed" });
    const rt = performance.now() - t;
    digestChars = d.length;

    if (r >= 2) { // two warm-up runs
      baseline.push(b); wrappedT.push(w); renderT.push(rt);
    }
  }
  const perCallUs = ((median(wrappedT) - median(baseline)) / calls) * 1000;
  return {
    rows_per_page: rows,
    fields_per_row: fields,
    calls,
    observe_us_per_call: Math.round(perCallUs * 10) / 10,
    observe_us_per_row: Math.round((perCallUs / rows) * 100) / 100,
    render_ms: Math.round(median(renderT) * 100) / 100,
    digest_chars: digestChars,
  };
}

const overheadRows = [
  overhead(10, 5),
  overhead(50, 10),
  overhead(100, 10),
  overhead(100, 30),
];

const avg = (xs: number[]) => Math.round(xs.reduce((a, b) => a + b, 0) / xs.length);
const clean = sizes.filter((s) => !s.faulty), faulty = sizes.filter((s) => s.faulty);
const digestSize = {
  clean_plain_chars: avg(clean.map((s) => s.plain)),
  clean_attributed_chars: avg(clean.map((s) => s.attributed)),
  faulty_plain_chars: avg(faulty.map((s) => s.plain)),
  faulty_attributed_chars: avg(faulty.map((s) => s.attributed)),
  max_attributed_chars: Math.max(...sizes.map((s) => s.attributed)),
};

const report = {
  generated: new Date().toISOString(),
  environment: { node: process.version, platform: `${os.platform()} ${os.arch()}`, cpu: os.cpus()[0]?.model ?? "unknown" },
  paper_corpus: { source: corpus.source, cases: corpus.cases.length, by_fault: byFault },
  overhead: overheadRows,
  digest_size: { ...digestSize, tokens_estimate: "characters / 4" },
};

writeFileSync(resolve(here, "benchmark-results.json"), JSON.stringify(report, null, 2) + "\n");

console.log("Paper corpus, cases flagged (plain / attributed):");
for (const [k, v] of Object.entries(byFault)) {
  console.log(`  ${k.padEnd(6)} ${v.plain}/${v.cases}  ${v.attributed}/${v.cases}  (YOUR SCRIPT ${v.yourScript}, TOOL ${v.tool})`);
}
console.log("Overhead:");
for (const o of overheadRows) {
  console.log(`  ${o.rows_per_page} rows x ${o.fields_per_row} fields: ${o.observe_us_per_call} us/call, render ${o.render_ms} ms`);
}
console.log("Digest size (chars):", digestSize);
