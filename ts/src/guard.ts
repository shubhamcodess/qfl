/**
 * DigestGuard: wrap tool handlers, observe responses, derive anomalies from the
 * declared schema (SPEC.md §2). Generic checks only -- no knowledge of which
 * fault occurred.
 *
 * Handlers take an arguments object, as MCP tools do:
 *   tools.list_invoices({ status: "unpaid", page: 2 })
 */
import { matchesType, ToolSchema, type SchemaDict } from "./schema.js";
import { pyRepr } from "./pythonStr.js";

export interface GroupStats {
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
  notes: Set<string>;
}

export type ToolArgs = Record<string, unknown>;
export type ToolFn = (args?: ToolArgs) => unknown;
export type Stats = Map<string, GroupStats>;

export function pythonTruthy(v: unknown): boolean {
  if (v === null || v === undefined || v === false) return false;
  if (typeof v === "number") return v !== 0;
  if (typeof v === "string") return v.length > 0;
  if (Array.isArray(v)) return v.length > 0;
  if (typeof v === "object") return Object.keys(v as object).length > 0;
  return true;
}

function bump(m: Map<string, number>, k: string): void {
  m.set(k, (m.get(k) ?? 0) + 1);
}

export class DigestGuard {
  readonly schemas: Record<string, ToolSchema>;
  stats: Stats = new Map();

  constructor(schemas: Record<string, ToolSchema | SchemaDict>) {
    this.schemas = {};
    for (const [name, s] of Object.entries(schemas)) {
      this.schemas[name] = s instanceof ToolSchema ? s : new ToolSchema(s);
    }
  }

  reset(): void {
    this.stats = new Map();
  }

  /** Wrap handlers so every response is observed before it is returned. */
  wrap<T extends Record<string, ToolFn>>(tools: T): T {
    const out: Record<string, ToolFn> = {};
    for (const [name, fn] of Object.entries(tools)) out[name] = this.wrapOne(name, fn);
    return out as T;
  }

  private wrapOne(name: string, fn: ToolFn): ToolFn {
    const guard = this;
    const wrapped = function (this: unknown, args?: ToolArgs) {
      const res = fn.call(this, args);
      try {
        guard.observe(name, args ?? {}, res);
      } catch (e) {
        guard.state(name, "").notes.add(String(e));
      }
      return res;
    };
    Object.defineProperty(wrapped, "name", { value: fn.name || name });
    return wrapped;
  }

  private state(name: string, label: string): GroupStats {
    const key = `${name}\u0000${label}`;
    let st = this.stats.get(key);
    if (!st) {
      st = {
        calls: 0, ids: new Set(), dups: 0, total: undefined, pages: new Map(),
        missing: new Map(), nulls: new Map(), badtype: new Map(),
        enum: new Map(), extra: new Set(), envelope: new Map(), notes: new Set(),
      };
      this.stats.set(key, st);
    }
    return st;
  }

  private observe(name: string, args: ToolArgs, res: unknown): void {
    const schema = this.schemas[name] ?? new ToolSchema();
    const label = schema.filters
      .filter((f) => args[f] !== undefined)
      .map((f) => `${f}=${pyRepr(args[f])}`)
      .join(", ");
    const st = this.state(name, label);
    if (res === null || typeof res !== "object" || Array.isArray(res)) {
      st.notes.add("response was not a mapping");
      return;
    }
    const resp = res as Record<string, unknown>;
    const rawItems = resp.items;
    const items: unknown[] = pythonTruthy(rawItems) ? (rawItems as unknown[]) : [];
    st.calls += 1;
    if (typeof resp.total_count === "number" && Number.isInteger(resp.total_count)) {
      st.total = resp.total_count;
    } else if ("total_count" in resp) {
      st.total = resp.total_count;
    }
    st.pages.set(args.page ?? 1, Boolean(resp.has_more));
    for (const [k, v] of Object.entries(resp)) {
      if (!schema.envelope.includes(k)) st.envelope.set(k, v);
    }
    for (const it of items) {
      if (it === null || typeof it !== "object" || Array.isArray(it)) {
        st.notes.add("an item was not a mapping");
        continue;
      }
      const item = it as Record<string, unknown>;
      const rid = item[schema.id];
      if (st.ids.has(rid)) st.dups += 1;
      st.ids.add(rid);
      for (const [f, spec] of Object.entries(schema.fields)) {
        if (!(f in item)) bump(st.missing, f);
        else if (item[f] === null || item[f] === undefined) bump(st.nulls, f);
        else if (!matchesType(item[f], spec.type)) bump(st.badtype, f);
        else if (spec.enum && !spec.enum.some((e) => e === item[f])) {
          let s = st.enum.get(f);
          if (!s) st.enum.set(f, (s = new Set()));
          s.add(typeof item[f] === "string" ? (item[f] as string) : pyRepr(item[f]));
        }
      }
      for (const k of Object.keys(item)) if (!(k in schema.fields)) st.extra.add(k);
    }
  }
}
