import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { DOC_LIST, buildIndex, markTerms, renderDoc, rewriteHref, search, slugify } from "../src/lib/docs";

const root = new URL("../../", import.meta.url);
const SOURCES = Object.fromEntries(DOC_LIST.map((d) => [d.slug, readFileSync(new URL(d.path, root), "utf8")]));
const doc = (slug: string) => DOC_LIST.find((d) => d.slug === slug)!;

test("heading ids match GitHub's, so links between docs keep working", () => {
  assert.equal(slugify("1. How QFL works"), "1-how-qfl-works");
  assert.equal(slugify("4. Observe calls with `DigestGuard`"), "4-observe-calls-with-digestguard");
  assert.equal(slugify('3.2 Attributed digest (`format: "attributed"`)'), "32-attributed-digest-format-attributed");
});

test("links to other docs stay on the docs page; other files open on GitHub", () => {
  assert.deepEqual(rewriteHref("GETTING_STARTED.md", doc("guide")), { href: "#/getting-started", external: false });
  assert.deepEqual(rewriteHref("../SPEC.md#4-opaque-encoding", doc("guide")), { href: "#/spec/4-opaque-encoding", external: false });
  assert.deepEqual(rewriteHref("docs/GUIDE.md", doc("overview")), { href: "#/guide", external: false });
  assert.deepEqual(rewriteHref("#quick-start", doc("overview")), { href: "#/overview/quick-start", external: false });
  assert.equal(rewriteHref("../SECURITY.md", doc("guide")).href, "https://github.com/shubhamcodess/qfl/blob/main/SECURITY.md");
  assert.equal(rewriteHref("javascript:alert(1)", doc("guide")).href, "#");
});

test("every link inside the docs to another doc lands on a heading that exists", () => {
  const ids = new Map(DOC_LIST.map((d) => [d.slug, new Set(renderDoc(d, SOURCES[d.slug]).headings.map((h) => h.id))]));
  const missing: string[] = [];
  for (const d of DOC_LIST) {
    for (const m of renderDoc(d, SOURCES[d.slug]).html.matchAll(/href="#\/([^/"]+)(?:\/([^"]+))?"/g)) {
      if (!ids.has(m[1])) missing.push(`${d.slug} → ${m[1]}`);
      else if (m[2] && !ids.get(m[1])!.has(m[2])) missing.push(`${d.slug} → ${m[1]}#${m[2]}`);
    }
  }
  assert.deepEqual(missing, []);
});

test("raw HTML from the README is never rendered", () => {
  const { html } = renderDoc(doc("overview"), SOURCES.overview);
  assert.ok(!/<(picture|img|source)\b/.test(html));
  assert.ok(html.includes('id="quick-start"'));
});

test("search finds sections by heading and text, and the ids match the rendered page", () => {
  const index = buildIndex(SOURCES);
  const hits = search(index, "digestguard");
  assert.ok(hits.length > 0);
  const rendered = new Map(DOC_LIST.map((d) => [d.slug, new Set(renderDoc(d, SOURCES[d.slug]).headings.map((h) => h.id))]));
  for (const s of index) if (s.id) assert.ok(rendered.get(s.slug)!.has(s.id), `${s.slug}#${s.id}`);
  assert.equal(search(index, "zzzz-not-in-docs").length, 0);
});

test("marked snippets are escaped", () => {
  assert.equal(markTerms("a <b> & guard", "guard"), "a &lt;b&gt; &amp; <mark>guard</mark>");
  assert.equal(markTerms("amp & x", "amp"), "<mark>amp</mark> &amp; x");
});
