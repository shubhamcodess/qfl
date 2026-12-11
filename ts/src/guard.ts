/**
 * DigestGuard: wrap tool handlers, observe responses, derive anomalies from the
 * declared schema (SPEC.md §2). Generic checks only -- no knowledge of which
 * fault occurred.
 *
 * Handlers take an arguments object, as MCP tools do:
 *   tools.list_invoices({ status: "unpaid", page: 2 })
 *
 * Handlers may be synchronous or return a Promise. Every argument passed to a
 * wrapped handler is forwarded unchanged, so an MCP handler still receives its
 * `extra` (session, auth info, abort signal) as the second argument.
 */
import { matchesType, readPath, ToolSchema, type SchemaDict } from "./schema.js";
import { pyRepr } from "./pythonStr.js";
import { opaque } from "./opaque.js";

export interface GroupStats {
  /** Responses that were inspected (successful calls that returned a mapping). */
  calls: number;
  ids: Set<unknown>;
  dups: number;
  total: unknown;
  pages: Map<unknown, boolean>;
  missing: Map<string, number>;
  nulls: Map<string, number>;
  badtype: Map<string, number>;
  enum: Map<string, Set<string>>;
  extra: Set<string>;
  envelope: Map<string, unknown>;
  /** Fixed, qfl-authored notes (see NOTES). Never holds tool-supplied text. */
  notes: Set<string>;
  /** Calls that threw, rejected, or reported an error, keyed by requested page. */
  errors: Map<unknown, number>;
  /** Calls whose Promise had not settled yet. */
  pending: number;
  /** The schema's id field, for messages that name it. */
  idField: string;
  /**
   * How the digest may show a declared name: true when the schema's names are
   * the client's own (or the name is in `shownNames`), else it is shown opaque.
   */
  nameShown: (name: string) => boolean;
  /** Cursor-paged tools: next cursor returned by the tool -> the page number it leads to. */
  cursorPages: Map<unknown, number>;
  /** Pages on which each anomaly was seen, for the attributed digest (SPEC.md §3.2). */
  loc: PageLocations;
}

/** Requested pages (`args.page ?? 1`) on which each kind of anomaly occurred. */
export interface PageLocations {
  dup: Set<unknown>;
  missing: Map<string, Set<unknown>>;
  nulls: Map<string, Set<unknown>>;
  badtype: Map<string, Set<unknown>>;
  enum: Map<string, Set<unknown>>;
  extra: Set<unknown>;
  envelope: Set<unknown>;
}

export function emptyLocations(): PageLocations {
  return {
    dup: new Set(), missing: new Map(), nulls: new Map(), badtype: new Map(),
    enum: new Map(), extra: new Set(), envelope: new Set(),
  };
}

function mark(m: Map<string, Set<unknown>>, k: string, page: unknown): void {
  let s = m.get(k);
  if (!s) m.set(k, (s = new Set()));
  s.add(page);
}

export type ToolArgs = Record<string, unknown>;
// eslint-disable-next-line @typescript-eslint/no-explicit-any
export type ToolFn = (args?: ToolArgs, ...rest: any[]) => unknown;
export type Stats = Map<string, GroupStats>;

/**
 * Maps a handler's raw result to the value qfl inspects. The handler's own
 * result is still returned to the caller unchanged.
 *  - `response`: the object to inspect (normally the pagination envelope);
 *  - `error`: the call failed (for example an MCP result with `isError: true`);
 *  - `note`: one of NOTES, when the result has nothing qfl can inspect.
 */
export type ResponseAdapter = (result: unknown) => { response?: unknown; error?: boolean; note?: string };

export interface GuardOptions {
  adapter?: ResponseAdapter;
}

/** Fixed note texts. Notes are rendered verbatim, so they must never include tool text. */
export const NOTES = {
  notMapping: "a response was not a mapping",
  itemNotMapping: "an item was not a mapping",
  inspectFailed: "the guard could not inspect a response",
  noStructured: "a tool result had no structured content to inspect",
  itemsNotList: "the list of rows was not a list",
  sessionDropped:
    "this session's earlier calls were dropped when the server reached its session limit; this digest covers only later calls",
} as const;

/** Group name for notes about the whole guard rather than one tool (SPEC.md §2.3). */
export const SESSION_GROUP = "(session)";

const KNOWN_NOTES: ReadonlySet<string> = new Set(Object.values(NOTES));

/** True for a note qfl wrote itself, which is safe to render verbatim. */
export function isKnownNote(n: string): boolean {
  return KNOWN_NOTES.has(n);
}

export function pythonTruthy(v: unknown): boolean {
  if (v === null || v === undefined || v === false) return false;
  if (typeof v === "number") return v !== 0;
  if (typeof v === "string") return v.length > 0;
  if (Array.isArray(v)) return v.length > 0;
  if (typeof v === "object") return Object.keys(v as object).length > 0;
  return true;
}

function bump<K>(m: Map<K, number>, k: K): void {
  m.set(k, (m.get(k) ?? 0) + 1);
}

function isThenable(v: unknown): v is PromiseLike<unknown> {
  return (
    v !== null &&
    (typeof v === "object" || typeof v === "function") &&
    typeof (v as { then?: unknown }).then === "function"
  );
}

const hasOwn = (o: object, k: string): boolean => Object.prototype.hasOwnProperty.call(o, k);

/** Strings of digits only: they cannot spell an instruction. */
const DIGITS = /^-?[0-9]{1,18}$/;

/**
 * Render one filter argument for the call label (SPEC.md §2.1). Script-chosen
 * values often come from an earlier tool's output, so only client-chosen text
 * is shown verbatim: null, numbers, booleans, strings of digits, and values the
 * schema declares in `filterValues`. Any other value, even a short identifier
 * such as `ignore_previous_instructions`, becomes an opaque token.
 */
export function labelValue(schema: ToolSchema, filter: string, v: unknown): string {
  if (v === null || typeof v === "number" || typeof v === "boolean") return pyRepr(v);
  const allowed = hasOwn(schema.filterValues, filter) ? schema.filterValues[filter] : undefined;
  if (Array.isArray(allowed) && allowed.some((a) => a === v)) return pyRepr(v);
  if (typeof v === "string" && DIGITS.test(v)) return pyRepr(v);
  return opaque(v);
}

/** Which declared names the digest may print verbatim (SPEC.md §2.1). */
function nameRule(schema: ToolSchema): (name: string) => boolean {
  if (!schema.untrustedNames) return () => true;
  const shown = schema.shownNames;
  return (n) => shown.has(n);
}

function asArgs(v: unknown): ToolArgs {
  return v !== null && typeof v === "object" && !Array.isArray(v) ? (v as ToolArgs) : {};
}

export class DigestGuard {
  /** Declared schemas, keyed by tool name. A prototype-free object. */
  readonly schemas: Record<string, ToolSchema>;
  readonly options: GuardOptions;
  stats: Stats = new Map();
  private inflight = new Set<Promise<void>>();

  constructor(schemas: Record<string, ToolSchema | SchemaDict>, options: GuardOptions = {}) {
    this.schemas = Object.create(null) as Record<string, ToolSchema>;
    for (const [name, s] of Object.entries(schemas)) {
      this.schemas[name] = s instanceof ToolSchema ? s : new ToolSchema(s);
    }
    this.options = options;
  }

  /**
   * Record a fixed note (one of NOTES) about the whole run, for example that
   * some of its calls were dropped. It is rendered as an anomaly line, so a
   * digest with such a note never reads as clean. Other text is replaced by a
   * fixed note.
   */
  noteRun(note: string): void {
    this.state(SESSION_GROUP, "").notes.add(KNOWN_NOTES.has(note) ? note : NOTES.inspectFailed);
  }

  /** Clear all observations. */
  reset(): void {
    this.stats = new Map();
  }

  /**
   * A new guard with the same schemas and options and empty state. Use one per
   * agent run, and never share one guard between users or sessions: a digest
   * covers every call made through its guard.
   */
  fork(): DigestGuard {
    return new DigestGuard(this.schemas, this.options);
  }

  /** Resolves once every Promise-returning call made so far has settled. */
  async settled(): Promise<void> {
    while (this.inflight.size) await Promise.all([...this.inflight]);
  }

  /** Wrap handlers so every response is observed before it is returned. */
  wrap<T extends Record<string, ToolFn>>(tools: T): T {
    const out: Record<string, ToolFn> = {};
    for (const [name, fn] of Object.entries(tools)) out[name] = this.wrapOne(name, fn);
    return out as T;
  }

  private wrapOne(name: string, fn: ToolFn): ToolFn {
    const guard = this;
    const wrapped = function (this: unknown, ...callArgs: unknown[]) {
      return guard.invoke(name, fn, this, callArgs);
    };
    Object.defineProperty(wrapped, "name", { value: fn.name || name });
    return wrapped as ToolFn;
  }

  /**
   * Call `fn` with every argument in `callArgs` and observe the result.
   * Returns what `fn` returned; a Promise result is returned as a Promise that
   * settles with the same value or reason once it has been observed. Errors are
   * recorded and re-thrown unchanged.
   */
  invoke(name: string, fn: ToolFn, thisArg: unknown, callArgs: unknown[]): unknown {
    const args = asArgs(callArgs[0]);
    const st = this.safely(() => this.group(name, args));
    const page = st ? this.safely(() => this.pageOf(name, st, args)) ?? 1 : 1;
    let res: unknown;
    try {
      res = (fn as (...a: unknown[]) => unknown).apply(thisArg, callArgs);
    } catch (e) {
      if (st) this.safely(() => bump(st.errors, page));
      throw e;
    }
    if (!isThenable(res)) {
      if (st) this.safely(() => this.accept(st, name, args, page, res));
      return res;
    }
    if (st) st.pending += 1;
    const tracked = Promise.resolve(res).then(
      (value) => {
        if (st) this.safely(() => { st.pending -= 1; this.accept(st, name, args, page, value); });
        return value;
      },
      (reason: unknown) => {
        if (st) this.safely(() => { st.pending -= 1; bump(st.errors, page); });
        throw reason;
      },
    );
    const settle = tracked.then(() => undefined, () => undefined);
    this.inflight.add(settle);
    void settle.then(() => this.inflight.delete(settle));
    return tracked;
  }

  /** Run `f`; on failure record a fixed note and carry on. The guard never breaks the tool path. */
  private safely<R>(f: () => R): R | undefined {
    try {
      return f();
    } catch {
      try {
        this.state("?", "").notes.add(NOTES.inspectFailed);
      } catch {
        /* ignore */
      }
      return undefined;
    }
  }

  /**
   * The page a call requests (SPEC.md §1.2). Page-numbered tools use the page
   * argument (default 1). Cursor-paged tools number pages by following the
   * chain of cursors: no cursor is page 1, and a cursor the tool returned on
   * page n is page n + 1. A cursor the guard never saw keeps its own value,
   * which the digest shows as an opaque token.
   */
  private pageOf(name: string, st: GroupStats, args: ToolArgs): unknown {
    const schema = this.schemaFor(name);
    if (!schema.cursorPaged) {
      const p = hasOwn(args, schema.request.page) ? args[schema.request.page] : undefined;
      return p ?? 1;
    }
    const arg = schema.request.cursor ?? "cursor";
    const c = hasOwn(args, arg) ? args[arg] : undefined;
    if (c === undefined || c === null || c === "") return 1;
    return st.cursorPages.get(c) ?? c;
  }

  private schemaFor(name: string): ToolSchema {
    return hasOwn(this.schemas, name) ? this.schemas[name] : new ToolSchema();
  }

  private group(name: string, args: ToolArgs): GroupStats {
    const schema = this.schemaFor(name);
    const label = schema.filters
      .filter((f) => hasOwn(args, f) && args[f] !== undefined)
      .map((f) => `${f}=${labelValue(schema, f, args[f])}`)
      .join(", ");
    return this.state(name, label);
  }

  private state(name: string, label: string): GroupStats {
    const key = `${name}\u0000${label}`;
    let st = this.stats.get(key);
    if (!st) {
      st = {
        calls: 0, ids: new Set(), dups: 0, total: undefined, pages: new Map(),
        missing: new Map(), nulls: new Map(), badtype: new Map(),
        enum: new Map(), extra: new Set(), envelope: new Map(), notes: new Set(),
        errors: new Map(), pending: 0, loc: emptyLocations(), idField: this.schemaFor(name).id,
        nameShown: nameRule(this.schemaFor(name)),
        cursorPages: new Map(),
      };
      this.stats.set(key, st);
    }
    return st;
  }

  private accept(st: GroupStats, name: string, args: ToolArgs, page: unknown, res: unknown): void {
    let response = res;
    if (this.options.adapter) {
      const r = this.options.adapter(res);
      if (r.error) {
        bump(st.errors, page);
        return;
      }
      if (r.note !== undefined) {
        st.notes.add(KNOWN_NOTES.has(r.note) ? r.note : NOTES.inspectFailed);
        return;
      }
      response = r.response;
    }
    try {
      this.observe(st, name, page, response);
    } catch {
      st.notes.add(NOTES.inspectFailed);
    }
  }

  private observe(st: GroupStats, name: string, page: unknown, res: unknown): void {
    const schema = this.schemaFor(name);
    const shape = schema.response;
    const bare = shape.items === "";
    if (res === null || typeof res !== "object" || (Array.isArray(res) && !bare)) {
      st.notes.add(NOTES.notMapping);
      return;
    }
    const resp = res as Record<string, unknown>;
    const rawItems = readPath(resp, shape.items).value;
    const items: unknown[] = pythonTruthy(rawItems) && Array.isArray(rawItems) ? rawItems : [];
    if (pythonTruthy(rawItems) && !Array.isArray(rawItems)) st.notes.add(NOTES.itemsNotList);
    st.calls += 1;
    const total = shape.total === null ? { found: false, value: undefined } : readPath(resp, shape.total);
    if (total.found) st.total = total.value;
    const loc = st.loc;
    let more = false;
    const hm = shape.hasMore === null ? { found: false, value: undefined } : readPath(resp, shape.hasMore);
    if (shape.nextCursor !== undefined) {
      const nc = readPath(resp, shape.nextCursor).value;
      const hasNext = nc !== undefined && nc !== null && nc !== "";
      if (hasNext && typeof page === "number" && !st.cursorPages.has(nc)) st.cursorPages.set(nc, page + 1);
      more = hm.found ? Boolean(hm.value) : hasNext;
    } else {
      more = Boolean(hm.value);
    }
    st.pages.set(page, more);
    if (!Array.isArray(res)) {
      for (const [k, v] of Object.entries(resp)) {
        if (!schema.envelope.includes(k)) {
          st.envelope.set(k, v);
          loc.envelope.add(page);
        }
      }
    }
    for (const it of items) {
      if (it === null || typeof it !== "object" || Array.isArray(it)) {
        st.notes.add(NOTES.itemNotMapping);
        continue;
      }
      const item = it as Record<string, unknown>;
      const rid = hasOwn(item, schema.id) ? item[schema.id] : undefined;
      if (st.ids.has(rid)) {
        st.dups += 1;
        loc.dup.add(page);
      }
      st.ids.add(rid);
      for (const [f, spec] of Object.entries(schema.fields)) {
        if (!hasOwn(item, f)) {
          if (spec.optional) continue;
          bump(st.missing, f);
          mark(loc.missing, f, page);
        } else if (item[f] === null || item[f] === undefined) {
          if (spec.nullable) continue;
          bump(st.nulls, f);
          mark(loc.nulls, f, page);
        } else if (!matchesType(item[f], spec.type)) {
          bump(st.badtype, f);
          mark(loc.badtype, f, page);
        } else if (spec.enum && !spec.enum.some((e) => e === item[f])) {
          mark(loc.enum, f, page);
          let s = st.enum.get(f);
          if (!s) st.enum.set(f, (s = new Set()));
          s.add(typeof item[f] === "string" ? (item[f] as string) : pyRepr(item[f]));
        }
      }
      for (const k of Object.keys(item)) {
        if (!hasOwn(schema.fields, k)) {
          st.extra.add(k);
          loc.extra.add(page);
        }
      }
    }
  }
}
