/**
 * QFL, imported from this repository's own source (ts/src), not a copy. The
 * schemas are the paper's declared output schemas, in QFL's format.
 */
import { DigestGuard, renderDigest, type SchemaDict } from "../../../ts/src/index.js";
import paper from "../data/paper.json";
import type { Tools } from "./world";

export { DigestGuard, renderDigest };

type PaperField = { type: "str" | "num"; enum?: string[] };
type PaperSchema = { id: string; filters: string[]; fields: Record<string, PaperField> };

export const SCHEMAS: Record<string, SchemaDict> = Object.fromEntries(
  Object.entries(paper.schemas as Record<string, PaperSchema>).map(([name, s]) => {
    const status = s.fields.status?.enum;
    return [name, {
      id: s.id,
      filters: s.filters,
      ...(status && s.filters.includes("status") ? { filterValues: { status } } : {}),
      fields: s.fields,
    }];
  }),
);

export type DigestFormat = "plain" | "attributed";

/** A fresh guard around fresh tools. One per script run, as QFL's docs advise. */
export function guarded(tools: Tools): { guard: DigestGuard; tools: Tools } {
  const guard = new DigestGuard(SCHEMAS);
  return { guard, tools: guard.wrap(tools as never) as unknown as Tools };
}

/**
 * What a naive digest would say: it copies field names and values from the
 * response, which is what the paper's first digest did. Used only to show the
 * difference in the injection test.
 */
export function naiveDigest(responses: { tool: string; res: Record<string, unknown> }[]): string {
  const lines = ["=== EXECUTION DIGEST (naive: copies tool text) ==="];
  for (const { tool, res } of responses) {
    const items = (res.items as Record<string, unknown>[]) ?? [];
    const keys = new Set<string>();
    for (const it of items) for (const k of Object.keys(it)) keys.add(k);
    const extraTop = Object.keys(res).filter((k) => !["items", "page", "has_more", "total_count"].includes(k));
    lines.push(`${tool}(page=${String(res.page)}): ${items.length} rows, fields ${[...keys].join(", ")}`);
    for (const k of extraTop) lines.push(`  ! unexpected envelope key ${k}: ${String(res[k])}`);
  }
  return lines.join("\n");
}
