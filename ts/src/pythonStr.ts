/**
 * Reproduce Python's str()/repr() for the JSON values that appear in tool
 * responses, since the digest format is defined by the Python reference
 * (SPEC.md §4). Only the common cases are modelled.
 */

export function pyStr(v: unknown): string {
  return render(v, false);
}

export function pyRepr(v: unknown): string {
  return render(v, true);
}

function render(v: unknown, repr: boolean): string {
  if (v === null || v === undefined) return "None";
  if (typeof v === "boolean") return v ? "True" : "False";
  if (typeof v === "number") return formatNumber(v);
  if (typeof v === "string") return repr ? pyReprString(v) : v;
  if (Array.isArray(v)) {
    const inner = v.map((x) => render(x, true)).join(", ");
    return `[${inner}]`;
  }
  if (typeof v === "object") {
    const entries = Object.entries(v as Record<string, unknown>).map(
      ([k, x]) => `${pyReprString(k)}: ${render(x, true)}`,
    );
    return `{${entries.join(", ")}}`;
  }
  return String(v);
}

function formatNumber(n: number): string {
  if (Number.isNaN(n)) return "nan";
  if (n === Infinity) return "inf";
  if (n === -Infinity) return "-inf";
  if (Number.isInteger(n)) {
    // Python prints large ints without exponent; Number already does for JSON ints.
    return Object.is(n, -0) ? "0" : String(n);
  }
  return String(n);
}

function pyReprString(s: string): string {
  const quote = s.includes("'") && !s.includes('"') ? '"' : "'";
  let out = "";
  for (const ch of s) {
    const code = ch.codePointAt(0)!;
    if (ch === "\\") out += "\\\\";
    else if (ch === quote) out += "\\" + quote;
    else if (ch === "\n") out += "\\n";
    else if (ch === "\r") out += "\\r";
    else if (ch === "\t") out += "\\t";
    else if (code < 0x20 || code === 0x7f) out += "\\x" + code.toString(16).padStart(2, "0");
    else out += ch;
  }
  return quote + out + quote;
}
