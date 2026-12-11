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
import { createHash } from "node:crypto";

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
  /**
   * Sessions kept before the least recently used one is dropped. Default 1000.
   * A dropped session that makes more calls, or asks for its digest, gets a
   * digest that says its earlier calls were dropped, so it never reads as clean.
   */
  maxSessions?: number;
  /**
   * Dropped session keys remembered so a returning session can be flagged.
   * Default 100,000 (or 10 x maxSessions, whichever is larger). Keys are stored
   * as hashes.
   */
  maxDroppedSessions?: number;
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
  /**
   * Wait for that session's pending calls, then render its digest. Does not
   * create or refresh the session. A session dropped by `maxSessions` gets a
   * digest that says so.
   */
  digestFor(sessionKey?: string, render?: RenderOptions): Promise<string>;
  /** Forget a session's observations, for example when the session closes. */
  endSession(sessionKey: string): void;
  /** Sessions dropped so far because of `maxSessions`. */
  readonly droppedSessions: number;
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
  const maxDropped = Math.max(1, options.maxDroppedSessions ?? Math.max(100_000, 10 * maxSessions));
  const sessions = new Map<string, DigestGuard>();
  // Hashes of dropped session keys, oldest first, so a returning session is flagged.
  const dropped = new Set<string>();
  let droppedCount = 0;
  // String(): a custom sessionKey may return a non-string at run time, and hashing
  // must never throw into the tool path.
  const hashKey = (k: unknown) => createHash("sha256").update(String(k)).digest("base64").slice(0, 22);

  const guardFor = (key?: string): DigestGuard => {
    if (key === undefined) return guard;
    let g = sessions.get(key);
    if (g) {
      sessions.delete(key); // refresh recency
    } else {
      g = guard.fork();
      const h = hashKey(key);
      if (dropped.delete(h)) g.noteRun(NOTES.sessionDropped);
      if (sessions.size >= maxSessions) {
        const oldest = sessions.keys().next().value as string;
        sessions.delete(oldest);
        droppedCount += 1;
        dropped.add(hashKey(oldest));
        if (dropped.size > maxDropped) dropped.delete(dropped.values().next().value as string);
      }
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
      // Read without creating or refreshing a session, so asking for a digest
      // never drops another session.
      let g = key === undefined ? guard : sessions.get(key);
      if (!g) {
        g = guard.fork();
        if (dropped.has(hashKey(key as string))) g.noteRun(NOTES.sessionDropped);
      }
      await g.settled();
      return renderDigest(g.stats, render);
    },
    endSession(key: string) {
      sessions.delete(key);
      dropped.delete(hashKey(key));
    },
    get droppedSessions() {
      return droppedCount;
    },
  };
}
