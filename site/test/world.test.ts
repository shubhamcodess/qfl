import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { makeTools, type Fault, type ToolName } from "../src/lib/world";

type Fixture = { fault: Fault | null; tool: ToolName; args: { status?: string; page: number }; response: unknown };
const pages: Fixture[] = JSON.parse(readFileSync(new URL("./fixtures/world-pages.json", import.meta.url), "utf8"));

test("the JavaScript world serves the same pages as the paper's Python harness", () => {
  assert.ok(pages.length > 200);
  for (const p of pages) {
    const got = makeTools(p.fault)[p.tool](p.args);
    assert.deepEqual(got, p.response, `${p.tool} ${JSON.stringify(p.args)} under ${JSON.stringify(p.fault)}`);
  }
});
