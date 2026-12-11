/**
 * Replays spec/fixtures.json through the TypeScript guard and requires every
 * digest to match byte for byte (SPEC.md §5), and the same for the attributed
 * digest in spec/fixtures-attributed.json. A call with `"error": true`
 * replays as a handler that throws.
 */
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { dirname, resolve } from "node:path";
import { DigestGuard, renderDigest, type RenderOptions } from "../dist/index.js";

interface Call { tool: string; args: Record<string, unknown>; response?: unknown; error?: boolean }
interface Fixture {
  name: string;
  schema: Record<string, never>;
  calls: Call[];
  expected_digest: string;
  options?: RenderOptions;
}

const here = dirname(fileURLToPath(import.meta.url));
const load = (file: string): Fixture[] => JSON.parse(readFileSync(resolve(here, "../../spec", file), "utf8"));
// fixtures.json: the v0.1 plain digest. fixtures-attributed.json: the v0.2 attributed digest.
const fixtures: Fixture[] = [...load("fixtures.json"), ...load("fixtures-attributed.json")];

for (const fx of fixtures) {
  test(`fixture: ${fx.name}`, () => {
    const guard = new DigestGuard(fx.schema);
    const queues = new Map<string, Call[]>();
    for (const c of fx.calls) {
      if (!queues.has(c.tool)) queues.set(c.tool, []);
      queues.get(c.tool)!.push(c);
    }
    const handlers: Record<string, (...a: unknown[]) => unknown> = {};
    for (const [tool, q] of queues) {
      handlers[tool] = () => {
        const c = q.shift()!;
        if (c.error) throw new Error("recorded failure");
        return c.response;
      };
    }
    const wrapped = guard.wrap(handlers);
    for (const c of fx.calls) {
      try {
        wrapped[c.tool](c.args);
      } catch {
        /* recorded failures are part of the fixture */
      }
    }
    assert.equal(renderDigest(guard.stats, fx.options), fx.expected_digest);
  });
}
