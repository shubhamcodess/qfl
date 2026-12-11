/**
 * Adapter: guard MCP tool handlers ({name: handler}).
 *
 * - Works with synchronous and async handlers, and forwards every argument, so
 *   the SDK's `extra` (sessionId, authInfo, signal, ...) still reaches the handler.
 * - Inspects `structuredContent` of an MCP CallToolResult (or a single JSON text
 *   block when there is no structured content), and records `isError: true`
 *   results as failed calls. A handler that returns the envelope directly is
 *   inspected as is.
 * - Keeps one guard per MCP session (taken from `extra.sessionId` by default), so
 *   one client's digest never reflects another client's calls.
 * - Handlers without a schema are passed through unchanged, not removed.
 */
import { DigestGuard, NOTES, type ResponseAdapter, type ToolFn } from "./guard.js";
import { renderDigest, type RenderOptions } from "./render.js";
import type { SchemaDict } from "./schema.js";
import type { ToolSchema } from "./schema.js";

function isPlainObject(v: unknown): v is Record<string, unknown> {
  return v !== null && typeof v === "object" && !Array.isArray(v);
}

/** Response adapter for MCP CallToolResult values (see ResponseAdapter). */
export const mcpResultAdapter: ResponseAdapter = (result) => {
  if (!isPlainObject(result)) return { response: result };
  const looksLikeCallToolResult =
    Array.isArray(result.content) || "structuredContent" in result || "isError" in result;
  if (!looksLikeCallToolResult) return { response: result };
  if (result.isError === true) return { error: true };
  if (isPlainObject(result.structuredContent)) return { response: result.structuredContent };
  if (Array.isArray(result.content)) {
    const texts = result.content.filter(
      (c): c is { type: "text"; text: string } =>
        isPlainObject(c) && c.type === "text" && typeof c.text === "string",
    );
    if (texts.length === 1) {
      try {
        const parsed: unknown = JSON.parse(texts[0].text);
        if (isPlainObject(parsed)) return { response: parsed };
      } catch {
        /* not JSON */
      }
    }
  }
  return { note: NOTES.noStructured };
};

export interface McpGuardOptions {
  /** Key that separates one client's calls from another's. Default: `extra.sessionId`. */
  sessionKey?: (extra: unknown) => string | undefined;
  /** Sessions kept before the least recently used one is dropped. Default 1000. */
  maxSessions?: number;
  /** Override the response adapter. Default: mcpResultAdapter. */
  adapter?: ResponseAdapter;
}

export interface GuardedMcpTools {
  /** Register these with your MCP server. */
  handlers: Record<string, ToolFn>;
  /** Guard for calls that carry no session key (for example stdio servers). */
  guard: DigestGuard;
  /** The guard holding one session's calls (created on first use). */
  guardFor(sessionKey?: string): DigestGuard;
  /** Wait for that session's pending calls, then render its digest. */
  digestFor(sessionKey?: string, render?: RenderOptions): Promise<string>;
  /** Forget a session's observations, for example when the session closes. */
  endSession(sessionKey: string): void;
}

const defaultSessionKey = (extra: unknown): string | undefined =>
  isPlainObject(extra) && typeof extra.sessionId === "string" ? extra.sessionId : undefined;

export function guardMcpTools(
  handlers: Record<string, ToolFn>,
  schemas: Record<string, SchemaDict | ToolSchema>,
  options: McpGuardOptions = {},
): GuardedMcpTools {
  const guard = new DigestGuard(schemas, { adapter: options.adapter ?? mcpResultAdapter });
  const sessionKey = options.sessionKey ?? defaultSessionKey;
  const maxSessions = Math.max(1, options.maxSessions ?? 1000);
  const sessions = new Map<string, DigestGuard>();

  const guardFor = (key?: string): DigestGuard => {
    if (key === undefined) return guard;
    let g = sessions.get(key);
    if (g) {
      sessions.delete(key); // refresh recency
    } else {
      g = guard.fork();
      if (sessions.size >= maxSessions) sessions.delete(sessions.keys().next().value as string);
    }
    sessions.set(key, g);
    return g;
  };

  const out: Record<string, ToolFn> = {};
  for (const [name, fn] of Object.entries(handlers)) {
    if (!Object.prototype.hasOwnProperty.call(schemas, name)) {
      out[name] = fn;
      continue;
    }
    const wrapped = function (this: unknown, ...callArgs: unknown[]) {
      let key: string | undefined;
      try {
        key = sessionKey(callArgs[1]);
      } catch {
        key = undefined;
      }
      return guardFor(key).invoke(name, fn, this, callArgs);
    };
    Object.defineProperty(wrapped, "name", { value: fn.name || name });
    out[name] = wrapped as ToolFn;
  }

  return {
    handlers: out,
    guard,
    guardFor,
    async digestFor(key?: string, render?: RenderOptions) {
      const g = guardFor(key);
      await g.settled();
      return renderDigest(g.stats, render);
    },
    endSession(key: string) {
      sessions.delete(key);
    },
  };
}
