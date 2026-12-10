/**
 * Replays spec/fixtures.json through the TypeScript guard and requires every
 * digest to match the Python reference byte for byte (SPEC.md §5).
 */
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { dirname, resolve } from "node:path";
import { DigestGuard, renderDigest } from "../dist/index.js";

interface Call { tool: string; args: Record<string, unknown>; response: unknown }
interface Fixture { name: string; schema: Record<string, never>; calls: Call[]; expected_digest: string }

const here = dirname(fileURLToPath(import.meta.url));
const fixtures: Fixture[] = JSON.parse(
  readFileSync(resolve(here, "../../spec/fixtures.json"), "utf8"),
);

for (const fx of fixtures) {
  test(`fixture: ${fx.name}`, () => {
    const guard = new DigestGuard(fx.schema);
    const queues = new Map<string, Call[]>();
    for (const c of fx.calls) {
      if (!queues.has(c.tool)) queues.set(c.tool, []);
      queues.get(c.tool)!.push(c);
    }
    const handlers: Record<string, (...a: unknown[]) => unknown> = {};
    for (const [tool, q] of queues) handlers[tool] = () => q.shift()!.response;
    const wrapped = guard.wrap(handlers);
    for (const c of fx.calls) wrapped[c.tool](c.args);
    assert.equal(renderDigest(guard.stats), fx.expected_digest);
  });
}
