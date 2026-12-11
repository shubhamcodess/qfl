/**
 * Response shapes other than the default envelope (SPEC.md §1.1, §1.3): renamed
 * and nested envelope fields, bare lists, cursor pagination, optional and
 * nullable fields, and schemas built from JSON Schema / MCP outputSchema.
 */
import { test } from "node:test";
import assert from "node:assert/strict";
import { DigestGuard, renderDigest, fromJsonSchema, schemasFromMcpTools, NOTES } from "../dist/index.js";

const clean = (d: string) => d.endsWith("No anomalies detected.");
const rows = (a: number, b: number) => Array.from({ length: b - a }, (_, i) => ({ id: `r${a + i}`, n: 1 }));
const fields = { id: { type: "str" }, n: { type: "num" } } as const;

test("renamed and nested envelope fields are read from where the tool puts them", () => {
  const g = new DigestGuard({
    search: { fields, response: { items: "results", total: "meta.total", hasMore: "meta.more" } },
  });
  const t = g.wrap({ search: () => ({ results: rows(0, 5), meta: { total: 9, more: false } }) });
  t.search({});
  const d = renderDigest(g.stats);
  assert.match(d, /5 distinct rows, tool declared total_count=9/);
  assert.match(d, /received 5 distinct rows but the tool declared 9/);
  assert.doesNotMatch(d, /undeclared response field/, "results and meta are expected keys");
});

test("an unexpected top-level key is still reported with a custom shape", () => {
  const g = new DigestGuard({ search: { fields, response: { items: "results", total: "count" } } });
  g.wrap({ search: () => ({ results: rows(0, 2), count: 2, debug: "x" }) }).search({});
  assert.match(renderDigest(g.stats), /undeclared response field <opaque #/);
});

test("a tool that returns a bare list is checked row by row", () => {
  const g = new DigestGuard({ list: { fields, response: { items: "" } } });
  g.wrap({ list: () => [...rows(0, 3), { id: "r0", n: null }] }).list({});
  const d = renderDigest(g.stats);
  assert.match(d, /3 distinct rows/);
  assert.match(d, /1 rows repeated an id already seen/);
  assert.match(d, /declared field 'n' is null in 1 rows/);
  assert.doesNotMatch(d, /not a mapping/);
});

test("items that are not a list produce a fixed note", () => {
  const g = new DigestGuard({ list: { fields } });
  g.wrap({ list: () => ({ items: "oops", page: 1, has_more: false, total_count: 0 }) }).list({});
  assert.match(renderDigest(g.stats), new RegExp(`guard note: ${NOTES.itemsNotList}`));
});

function cursorTool(pages: Array<{ id: string; n: number }[]>, total: number) {
  return ({ cursor }: { cursor?: string } = {}) => {
    const i = cursor ? Number(cursor.slice(1)) : 0;
    return { items: pages[i], total_count: total, next_cursor: i + 1 < pages.length ? `c${i + 1}` : null };
  };
}

test("cursor pagination: an unfollowed next cursor is reported, a followed chain is clean", () => {
  const schema = { list: { fields, response: { nextCursor: "next_cursor" }, request: { cursor: "cursor" } } };
  const pages = [rows(0, 4), rows(4, 8), rows(8, 10)];

  const g = new DigestGuard(schema);
  const t = g.wrap({ list: cursorTool(pages, 10) });
  const p1 = t.list({}) as { next_cursor: string };
  t.list({ cursor: p1.next_cursor });
  const d = renderDigest(g.stats);
  assert.match(d, /page 2 said has_more=true and no later page was fetched/);
  assert.doesNotMatch(d, /c1|c2/, "cursor values never appear");
  assert.match(
    renderDigest(g.stats, { format: "attributed" }),
    /YOUR SCRIPT stopped early: page 2 said has_more=true and page 3 was never requested/,
  );

  const g2 = new DigestGuard(schema);
  const t2 = g2.wrap({ list: cursorTool(pages, 10) });
  let r = t2.list({}) as { next_cursor: string | null };
  while (r.next_cursor) r = t2.list({ cursor: r.next_cursor }) as { next_cursor: string | null };
  assert.ok(clean(renderDigest(g2.stats)), renderDigest(g2.stats));
  assert.match(renderDigest(g2.stats, { format: "attributed" }), /pages fetched \[1, 2, 3\]/);
});

test("cursor pagination: a truncated listing is a TOOL problem", () => {
  const schema = { list: { fields, response: { nextCursor: "next_cursor" }, request: { cursor: "cursor" } } };
  const g = new DigestGuard(schema);
  const t = g.wrap({ list: cursorTool([rows(0, 4), rows(4, 6)], 10) });
  let r = t.list({}) as { next_cursor: string | null };
  while (r.next_cursor) r = t.list({ cursor: r.next_cursor }) as { next_cursor: string | null };
  assert.match(
    renderDigest(g.stats, { format: "attributed" }),
    /TOOL: the tool ended the listing \(has_more=false on page 2\) after 6 distinct rows but declared total_count=10/,
  );
});

test("optional and nullable fields are not reported when absent or null", () => {
  const g = new DigestGuard({
    list: { fields: { id: { type: "str" }, note: { type: "str", optional: true }, due: { type: "str", nullable: true } } },
  });
  g.wrap({
    list: () => ({ items: [{ id: "a", due: null }, { id: "b", note: "x", due: "2026-12-01" }], page: 1, has_more: false, total_count: 2 }),
  }).list({});
  assert.ok(clean(renderDigest(g.stats)), renderDigest(g.stats));

  const g2 = new DigestGuard({ list: { fields: { id: { type: "str" }, due: { type: "str", optional: true } } } });
  g2.wrap({ list: () => ({ items: [{ id: "a", due: null }], page: 1, has_more: false, total_count: 1 }) }).list({});
  assert.match(renderDigest(g2.stats), /declared field 'due' is null in 1 rows/, "optional does not mean nullable");
});

const outputSchema = {
  type: "object",
  properties: {
    issues: { type: "array", items: { $ref: "#/$defs/Issue" } },
    totalCount: { type: "integer" },
    nextCursor: { type: ["string", "null"] },
  },
  required: ["issues"],
  $defs: {
    Issue: {
      type: "object",
      properties: {
        key: { type: "string" },
        points: { anyOf: [{ type: "integer" }, { type: "null" }] },
        state: { type: "string", enum: ["open", "closed"] },
        assignee: { type: "string" },
      },
      required: ["key", "points", "state"],
    },
  },
};

test("fromJsonSchema reads rows, required, nullable, enum and pagination fields", () => {
  const s = fromJsonSchema(outputSchema, { filters: ["project"] });
  assert.equal(s.id, "key");
  assert.deepEqual(s.response, { items: "issues", total: "totalCount", hasMore: "has_more", nextCursor: "nextCursor" });
  assert.deepEqual(s.request, { cursor: "cursor" });
  assert.deepEqual({ ...s.fields }, {
    key: { type: "str" },
    points: { type: "int", nullable: true },
    state: { type: "str", enum: ["open", "closed"] },
    assignee: { type: "str", optional: true },
  });
  assert.deepEqual(s.envelope, ["issues", "totalCount", "nextCursor"]);
  assert.deepEqual(s.filters, ["project"]);
});

test("a schema built from outputSchema catches a renamed required field", () => {
  const g = new DigestGuard({ list_issues: fromJsonSchema(outputSchema) });
  const page = (i: number, rename: boolean) =>
    Array.from({ length: 3 }, (_, j) => {
      const r: Record<string, unknown> = { key: `K-${i * 3 + j}`, points: null, state: "open" };
      if (rename) {
        r.story_points = r.points;
        delete r.points;
      }
      return r;
    });
  const t = g.wrap({
    list_issues: ({ cursor }: { cursor?: string } = {}) =>
      cursor ? { issues: page(1, true), totalCount: 6, nextCursor: null } : { issues: page(0, false), totalCount: 6, nextCursor: "n1" },
  });
  t.list_issues({});
  t.list_issues({ cursor: "n1" });
  const d = renderDigest(g.stats, { format: "attributed" });
  assert.match(d, /TOOL: declared field 'points' absent from 3 rows on page\(s\) \[2\]/);
  assert.doesNotMatch(d, /assignee/, "an optional field that is never sent is fine");
  assert.doesNotMatch(d, /'points' is null/, "a nullable field may be null");
});

test("fromJsonSchema accepts a bare array of rows", () => {
  const s = fromJsonSchema({ type: "array", items: { type: "object", properties: { id: { type: "integer" } }, required: ["id"] } });
  assert.deepEqual(s.response, { items: "" });
  assert.equal(s.envelope, undefined);
});

test("fromJsonSchema refuses a schema with no list of rows instead of guessing", () => {
  assert.throws(() => fromJsonSchema({ type: "object", properties: { name: { type: "string" } } }), /no array of row objects/);
});

test("schemasFromMcpTools converts listing tools and names the rest", () => {
  const { schemas, skipped } = schemasFromMcpTools([
    { name: "list_issues", outputSchema },
    { name: "get_issue", outputSchema: { type: "object", properties: { key: { type: "string" } } } },
    { name: "ping" },
  ]);
  assert.deepEqual(Object.keys(schemas), ["list_issues"]);
  assert.deepEqual(skipped, ["get_issue", "ping"]);
});
