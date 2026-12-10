/**
 * Replays the paper's 24 cases (8 clean, 16 faulty) through the TS guard:
 * every faulty case must be flagged and every clean case must stay clear.
 * The corpus is generated from the paper harness; see spec/paper_corpus.json.
 */
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { dirname, resolve } from "node:path";
import { DigestGuard, renderDigest } from "../dist/index.js";

interface Call { tool: string; args: Record<string, unknown>; response: unknown }
interface Case { id: string; faulty: boolean; fault: { type: string } | null; calls: Call[] }
interface Corpus { schemas: Record<string, never>; cases: Case[] }

const here = dirname(fileURLToPath(import.meta.url));
const corpus: Corpus = JSON.parse(readFileSync(resolve(here, "../../spec/paper_corpus.json"), "utf8"));

function flagged(c: Case): boolean {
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
  return !renderDigest(guard.stats).endsWith("No anomalies detected.");
}

test("paper corpus", () => {
  let tp = 0, fp = 0, tn = 0, fn = 0;
  const missed: string[] = [], alarms: string[] = [];
  for (const c of corpus.cases) {
    const got = flagged(c);
    if (c.faulty && got) tp++;
    else if (c.faulty) { fn++; missed.push(c.id); }
    else if (got) { fp++; alarms.push(c.id); }
    else tn++;
  }
  assert.deepEqual(missed, [], "faulty cases not flagged");
  assert.deepEqual(alarms, [], "clean cases with false alarms");
  assert.equal(tp, 16);
  assert.equal(tn, 8);
});
