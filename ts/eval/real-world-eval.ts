/**
 * Real-world eval: snapshots of real paginated API responses (Open Library,
 * PokeAPI) replayed through the qfl guard with seeded quiet faults.
 *
 * Design notes
 * - Rows are real API data. The snapshot is treated as a complete world:
 *   total_count is the number of snapshotted rows and has_more is false on the
 *   last page, so the clean baseline is consistent by construction.
 * - Every fault must change at least one response (asserted), so a detection is
 *   a real inconsistency, not a harness artifact.
 * - "scale" changes a numeric value within its declared type. The guard cannot
 *   see it (a known limit, stated in SPEC.md) and the eval asserts that
 *   honestly instead of pretending to detect it.
 *
 *   npm run build && node --test eval/real-world-eval.ts
 */
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync, writeFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { dirname, resolve } from "node:path";
import { DigestGuard, renderDigest, ToolSchema } from "../dist/index.js";

const here = dirname(fileURLToPath(import.meta.url));
const data = (name: string) => JSON.parse(readFileSync(resolve(here, "../../spec/real_world", name), "utf8"));

interface Source {
  name: string;
  files: string[];
  tool: string;
  schema: Record<string, unknown>;
  /** Map one real API page to the qfl envelope. */
  normalize: (raw: any, page: number) => Record<string, unknown>;
}

const SOURCES: Source[] = [
  {
    name: "openlibrary",
    files: ["openlibrary_p1.json", "openlibrary_p2.json", "openlibrary_p3.json"],
    tool: "search_books",
    schema: {
      id: "key", filters: ["q"],
      fields: { key: { type: "str" }, title: { type: "str" }, edition_count: { type: "num" } },
    },
    normalize: (raw) => ({
      items: raw.docs.map((d: any) => ({ key: d.key, title: d.title ?? null, edition_count: d.edition_count })),
    }),
  },
  {
    name: "pokeapi",
    files: ["pokeapi_off0.json", "pokeapi_off20.json", "pokeapi_off40.json"],
    tool: "list_pokemon",
    schema: { id: "name", fields: { name: { type: "str" }, url: { type: "str" } } },
    normalize: (raw) => ({ items: raw.results }),
  },
];

type Fault = {
  type: string;
  detectable: boolean;
  /** Mutate page `i` (0-based); return the response. */
  apply: (r: any, i: number, last: number) => any;
};

const FAULTS: Fault[] = [
  {
    type: "trunc", detectable: true,
    apply: (r, i) => (i === 0 ? { ...r, items: r.items.slice(0, 5), has_more: false } : { ...r, items: [], has_more: false }),
  },
  { type: "empty", detectable: true, apply: (r, i) => (i === 0 ? { ...r, items: [], has_more: false } : r) },
  {
    type: "rename", detectable: true,
    apply: (r, i) => {
      if (i < 1) return r;
      const f = Object.keys(r.items[0] ?? {}).find((k) => k !== "key" && k !== "name") ?? "name";
      return { ...r, items: r.items.map((it: any) => { const c = { ...it }; c[`${f}_v2`] = c[f]; delete c[f]; return c; }) };
    },
  },
  {
    type: "null", detectable: true,
    apply: (r, i) => {
      if (i < 1) return r;
      const f = "title" in (r.items[0] ?? {}) ? "title" : "url";
      return { ...r, items: r.items.map((it: any, j: number) => (j % 3 === 0 ? { ...it, [f]: null } : it)) };
    },
  },
  {
    type: "dup", detectable: true, // page 2 repeats page 1's rows
    apply: (r, i, prev) => (i === 1 ? { ...r, items: prev("items").map((it: any) => ({ ...it })) } : r),
  },
  {
    type: "scale", detectable: false, // schema-consistent lie: documented blind spot
    apply: (r, i) => {
      if (i < 1) return r;
      const numeric = r.items.some((it: any) => "edition_count" in it);
      return { ...r, items: r.items.map((it: any) => (numeric ? { ...it, edition_count: (it.edition_count ?? 1) * 100 } : { ...it, url: it.url + "?v=2" })) };
    },
  },
];

interface Result { source: string; fault: string; flagged: boolean; expected: boolean }

function replay(src: Source, fault: Fault | null): { flagged: boolean; digest: string; changed: boolean } {
  const guard = new DigestGuard({ [src.tool]: new ToolSchema(src.schema as never) });
  const raw = src.files.map((f, i) => src.normalize(data(f), i + 1));
  const total = raw.reduce((n, p) => n + p.items.length, 0);
  const pages = raw.map((p, i) => ({ ...p, page: i + 1, has_more: i < raw.length - 1, total_count: total }));
  let changed = false;
  let queue: any[] = [];
  const tools = guard.wrap({ [src.tool]: () => queue.shift() });
  const sent: any[] = [];
  pages.forEach((p, i) => {
    let raw = p;
    if (fault) {
      raw = fault.apply({ ...p, items: [...p.items] }, i, (k: string) => sent.map((x) => x[k]));
      if (JSON.stringify(raw) !== JSON.stringify(p)) changed = true;
    }
    sent.push(raw);
    queue.push(raw);
    tools[src.tool]({ q: 1, page: i + 1 });
  });
  const digest = renderDigest(guard.stats);
  return { flagged: !digest.endsWith("No anomalies detected."), digest, changed };
}

const results: Result[] = [];

for (const src of SOURCES) {
  test(`${src.name}: clean real pages raise no alarm`, () => {
    const { flagged, digest } = replay(src, null);
    assert.equal(flagged, false, digest);
  });

  for (const fault of FAULTS) {
    test(`${src.name}: ${fault.type} ${fault.detectable ? "is detected" : "is a documented blind spot"}`, () => {
      const { flagged, digest, changed } = replay(src, fault);
      assert.equal(changed, true, `${fault.type} changed no response`);
      results.push({ source: src.name, fault: fault.type, flagged, expected: fault.detectable });
      assert.equal(flagged, fault.detectable, digest);
    });
  }
}

test.after(() => {
  const detectable = results.filter((r) => r.expected);
  const detected = detectable.filter((r) => r.flagged).length;
  const falseAlarms = results.filter((r) => !r.expected && r.flagged).length;
  const report = {
    generated: new Date().toISOString(),
    sources: SOURCES.map((s) => s.name),
    detectable_faults: detectable.length,
    detected,
    detection_rate: detectable.length ? detected / detectable.length : null,
    blind_spot_faults: results.length - detectable.length,
    false_alarms_on_blind_spots: falseAlarms,
    results,
  };
  writeFileSync(resolve(here, "real-world-results.json"), JSON.stringify(report, null, 2) + "\n");
  console.log(`\nreal-world eval: detected ${detected}/${detectable.length} detectable faults` +
    ` across ${SOURCES.length} real APIs; ${falseAlarms} false alarm(s) on ${results.length - detectable.length} blind-spot runs`);
});
