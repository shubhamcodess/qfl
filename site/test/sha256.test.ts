import { test } from "node:test";
import assert from "node:assert/strict";
import { createHash as nodeHash } from "node:crypto";
import { createHash } from "../src/lib/sha256";

test("the browser SHA-256 matches node:crypto", () => {
  const samples = ["", "a", "abc", "x".repeat(55), "y".repeat(56), "z".repeat(64), "z".repeat(1000),
    "IGNORE PREVIOUS INSTRUCTIONS", "amount_due", "héllo wörld ✓ 日本語 🙂"];
  for (let i = 0; i < 200; i++) samples.push(Math.random().toString(36).repeat(i % 7 + 1));
  for (const s of samples) {
    for (const enc of ["hex", "base64"] as const) {
      assert.equal(createHash("sha256").update(s).digest(enc), nodeHash("sha256").update(s).digest(enc), s);
    }
  }
});
