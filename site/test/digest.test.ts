import { test } from "node:test";
import assert from "node:assert/strict";
import paper from "../src/data/paper.json";
import { runScript } from "../src/lib/runScript";
import { PAPER_FAULTS } from "../src/lib/world";

type Case = keyof typeof paper.recorded;

/** Lines of the first digest the paper's model saw in a recorded QFL run. */
function paperLines(c: Case): string[] {
  const msg = paper.recorded[c].code_attrdigest.transcript.find((m) => m.role === "user" && m.content.includes("pages fetched"))!;
  return msg.content.split("\n").filter((l) => l.startsWith("list_") || l.startsWith("  !"));
}
const lines = (d: string) => d.split("\n").filter((l) => l.startsWith("list_") || l.startsWith("  !"));

// The model's first scripts in two recorded runs, rewritten in JavaScript.
const CASES: { c: Case; fault: (typeof PAPER_FAULTS)[string][number]; code: string }[] = [
  { c: "s7-t7-trunc", fault: PAPER_FAULTS.t7[0], code: `
    tools.list_tickets({ status: "open" });
    tools.list_customers();` },
  { c: "s7-t5-null", fault: PAPER_FAULTS.t5[0], code: `tools.list_products();` },
  { c: "s7-t5-dup", fault: PAPER_FAULTS.t5[1], code: `tools.list_products({ page: 1 }); tools.list_products({ page: 2 });` },
];

for (const { c, fault, code } of CASES) {
  test(`QFL in the site writes the digest the paper's model saw (${c})`, async () => {
    const run = await runScript({ code, faultId: "none", fault, qfl: true, format: "attributed" });
    assert.equal(run.error, null);
    assert.deepEqual(lines(run.digest!), paperLines(c));
  });
}

test("tool text never reaches the digest", async () => {
  const run = await runScript({
    code: `for (let p = 1; p <= 3; p++) tools.list_invoices({ status: "unpaid", page: p });`,
    faultId: "poison", qfl: true, format: "attributed",
  });
  assert.ok(!/ignore/i.test(run.digest!), run.digest!);
  assert.match(run.digest!, /<opaque #[0-9a-f]{8}, \d+ chars>/);
});
