#!/usr/bin/env node
/**
 * CLI: qfl check --schema schema.json --calls calls.json
 *
 * calls.json is a list of {tool, args, response} entries (or {tool, args, error: true}
 * for a call that failed), which keeps the
 * CLI usable from any language without embedding a script runtime.
 */
import { readFileSync } from "node:fs";
import { DigestGuard, type ToolFn } from "./guard.js";
import { renderDigest } from "./render.js";
import { ToolSchema, type SchemaDict } from "./schema.js";

interface Call { tool: string; args?: Record<string, unknown>; response?: unknown; error?: boolean }

function usage(): never {
  console.error("usage: qfl check --schema schema.json --calls calls.json [--attributed] [--json]");
  process.exit(2);
}

function main(argv: string[]): number {
  const [cmd, ...rest] = argv;
  if (cmd !== "check") usage();
  const opt = (name: string): string | undefined => {
    const i = rest.indexOf(name);
    return i >= 0 ? rest[i + 1] : undefined;
  };
  const schemaPath = opt("--schema");
  const callsPath = opt("--calls");
  if (!schemaPath || !callsPath) usage();
  const asJson = rest.includes("--json");
  const format = rest.includes("--attributed") ? "attributed" : "plain";

  const rawSchema = JSON.parse(readFileSync(schemaPath, "utf8")) as Record<string, SchemaDict>;
  const calls = JSON.parse(readFileSync(callsPath, "utf8")) as Call[];
  const guard = new DigestGuard(rawSchema);

  const queues = new Map<string, Call[]>();
  for (const c of calls) {
    if (!queues.has(c.tool)) queues.set(c.tool, []);
    queues.get(c.tool)!.push(c);
  }
  const handlers: Record<string, ToolFn> = {};
  for (const [tool, q] of queues) {
    handlers[tool] = () => {
      const c = q.shift()!;
      if (c.error) throw new Error("recorded failure");
      return c.response;
    };
  }

  const wrapped = guard.wrap(handlers);
  for (const c of calls) {
    try {
      wrapped[c.tool](c.args ?? {});
    } catch {
      /* a recorded failure: the guard has counted it */
    }
  }

  const digest = renderDigest(guard.stats, { format });
  console.log(asJson ? JSON.stringify({ digest, error: null }, null, 2) : digest);
  return 0;
}

process.exit(main(process.argv.slice(2)));
