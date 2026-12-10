/** Adapter: guard MCP-style tool handlers ({name: handler}). */
import { DigestGuard, type ToolFn } from "./guard.js";
import { ToolSchema, type SchemaDict } from "./schema.js";

export function guardMcpTools(
  handlers: Record<string, ToolFn>,
  schemas: Record<string, SchemaDict>,
): { handlers: Record<string, ToolFn>; guard: DigestGuard } {
  const guard = new DigestGuard(schemas);
  const filtered: Record<string, ToolFn> = {};
  for (const [n, f] of Object.entries(handlers)) if (n in schemas) filtered[n] = f;
  return { handlers: guard.wrap(filtered), guard };
}
