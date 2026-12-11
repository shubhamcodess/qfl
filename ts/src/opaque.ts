/** Opaque encoding of tool-supplied values (SPEC.md §4). */
import { createHash } from "node:crypto";
import { pyStr } from "./pythonStr.js";

/** Length in Unicode code points, as Python's len() counts a str. */
function codePoints(s: string): number {
  let n = 0;
  for (let i = 0; i < s.length; i++) {
    const c = s.charCodeAt(i);
    if (c >= 0xd800 && c <= 0xdbff && i + 1 < s.length) {
      const d = s.charCodeAt(i + 1);
      if (d >= 0xdc00 && d <= 0xdfff) i++;
    }
    n++;
  }
  return n;
}

/**
 * `<opaque #{first 8 hex of sha256(str(x))}, {len(str(x))} chars>`. Never throws:
 * a value that cannot be turned into text is hashed as a fixed placeholder.
 */
export function opaque(s: unknown): string {
  let text: string;
  try {
    text = typeof s === "string" ? s : pyStr(s);
  } catch {
    text = "<unrenderable value>";
  }
  const hash = createHash("sha256").update(text, "utf8").digest("hex").slice(0, 8);
  return `<opaque #${hash}, ${codePoints(text)} chars>`;
}
