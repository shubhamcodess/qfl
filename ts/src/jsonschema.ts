/**
 * Build qfl tool schemas from JSON Schema, for example an MCP tool's
 * `outputSchema` (SPEC.md §1.3). Only the parts qfl checks are read: the list of
 * rows, the row fields with their types, enums, `required` and nullability, and
 * the pagination fields. Anything that cannot be mapped is left unchecked
 * rather than guessed.
 */
import type { FieldSpec, FieldType, SchemaDict } from "./schema.js";

type Json = Record<string, unknown>;

export interface FromJsonSchemaOptions {
  /** Row field that identifies a row. Default: `id` if present, else the first required string or integer field. */
  id?: string;
  /** Request arguments that distinguish one result set from another (see `filters`). */
  filters?: string[];
  filterValues?: Record<string, unknown[]>;
  /** Request argument that carries the cursor, for cursor-paged tools. Default `cursor` when a next-cursor field is found. */
  cursorArg?: string;
  /** Request argument that carries the page number. Default `page`. */
  pageArg?: string;
  /**
   * Field names in an output schema are written by the tool server, so by
   * default the digest shows them as opaque tokens (SPEC.md §2.2). Pass `true`
   * if you wrote the schema yourself, or a list of names to show verbatim.
   * A name passed as `id` is always shown.
   */
  trustNames?: boolean | string[];
  /**
   * Pagination fields of the response: a key or dotted path, or `null` when the
   * response has none. Without these, only unambiguous names are recognised
   * (SPEC.md §1.3); names such as `count` or `next` mean different things in
   * different APIs, so they are never guessed.
   */
  total?: string | null;
  hasMore?: string | null;
  nextCursor?: string | null;
}

/** At most this many row fields are read; the rest count as undeclared. */
export const MAX_FIELDS = 200;

const ITEMS_NAMES = ["items", "results", "data", "records", "rows", "entries", "list"];
// Names recognised without being told. Each means the same thing in every API we know of.
const TOTAL_NAMES = ["total_count", "totalCount", "total_results", "totalResults"];
const HAS_MORE_NAMES = ["has_more", "hasMore", "has_next", "hasNext", "has_next_page", "hasNextPage"];
const CURSOR_NAMES = ["next_cursor", "nextCursor", "next_page_token", "nextPageToken", "end_cursor", "endCursor"];

/**
 * Top-level names that look like pagination but mean different things in
 * different APIs (`count` is the page size in some and the total in others;
 * `next` is often a URL). They are never used unless the caller names them,
 * and `schemasFromMcpTools` lists them in `unsure`.
 */
export const AMBIGUOUS_PAGINATION_NAMES: readonly string[] = [
  "total", "count", "size", "more", "cursor", "next", "next_page", "nextPage", "next_url", "nextUrl", "page_token", "pageToken",
];

const isObj = (v: unknown): v is Json => v !== null && typeof v === "object" && !Array.isArray(v);
const own = (o: Json, k: string) => Object.prototype.hasOwnProperty.call(o, k);

/** Resolve a local `$ref` (`#/$defs/x`, `#/definitions/x`), at most 32 hops. */
function deref(node: unknown, root: Json): Json | undefined {
  let cur = node;
  for (let i = 0; i < 32 && isObj(cur) && typeof cur.$ref === "string"; i++) {
    const ref = cur.$ref;
    if (!ref.startsWith("#/")) return undefined;
    let target: unknown = root;
    for (const raw of ref.slice(2).split("/")) {
      const part = raw.replace(/~1/g, "/").replace(/~0/g, "~");
      target = isObj(target) && own(target, part) ? target[part] : undefined;
    }
    cur = target;
  }
  return isObj(cur) && cur.$ref === undefined ? cur : undefined;
}

/** The JSON types a node allows, looking through `anyOf`/`oneOf` and `nullable`. */
function typesOf(node: Json, root: Json): { types: Set<string>; nullable: boolean } {
  const types = new Set<string>();
  let nullable = node.nullable === true;
  const add = (n: Json) => {
    const t = n.type;
    for (const x of Array.isArray(t) ? t : t === undefined ? [] : [t]) {
      if (x === "null") nullable = true;
      else if (typeof x === "string") types.add(x);
    }
    if (n.const === null) nullable = true;
  };
  add(node);
  for (const key of ["anyOf", "oneOf"]) {
    const alts = node[key];
    if (!Array.isArray(alts)) continue;
    for (const a of alts) {
      const r = deref(a, root);
      if (r) add(r);
    }
  }
  if (types.size === 0 && Array.isArray(node.enum)) {
    for (const e of node.enum) {
      if (e === null) nullable = true;
      else types.add(typeof e === "number" ? "number" : typeof e);
    }
  }
  return { types, nullable };
}

function fieldType(types: Set<string>): FieldType {
  if (types.size !== 1) return "any";
  switch ([...types][0]) {
    case "string":
      return "str";
    case "integer":
      return "int";
    case "number":
      return "num";
    case "boolean":
      return "bool";
    default:
      return "any";
  }
}

function properties(node: Json, root: Json): Record<string, Json> {
  const out: Record<string, Json> = Object.create(null);
  const seen = new Set<Json>();
  const merge = (n: Json | undefined) => {
    if (!n || seen.has(n)) return;
    seen.add(n);
    if (isObj(n.properties)) {
      for (const [k, v] of Object.entries(n.properties)) {
        const r = deref(v, root);
        if (r) out[k] = r;
      }
    }
    if (Array.isArray(n.allOf)) for (const a of n.allOf) merge(deref(a, root));
  };
  merge(node);
  return out;
}

function required(node: Json, root: Json): Set<string> {
  const out = new Set<string>();
  const seen = new Set<Json>();
  const merge = (n: Json | undefined) => {
    if (!n || seen.has(n)) return;
    seen.add(n);
    if (Array.isArray(n.required)) for (const r of n.required) if (typeof r === "string") out.add(r);
    if (Array.isArray(n.allOf)) for (const a of n.allOf) merge(deref(a, root));
  };
  merge(node);
  return out;
}

/** The row schema of an array node, if its items are objects. */
function rowSchema(node: Json, root: Json): Json | undefined {
  const { types } = typesOf(node, root);
  if (!types.has("array")) return undefined;
  const items = deref(node.items, root);
  if (!items) return undefined;
  const t = typesOf(items, root).types;
  return t.has("object") || isObj(items.properties) ? items : undefined;
}

function pick(props: Record<string, Json>, names: string[], ok: (n: Json) => boolean): string | undefined {
  return names.find((n) => props[n] !== undefined && ok(props[n]));
}

/**
 * Convert a JSON Schema for a tool's *output* into a qfl schema. The schema may
 * describe a paginated envelope (an object holding an array of row objects) or
 * a bare array of row objects.
 */
export function fromJsonSchema(schema: unknown, opts: FromJsonSchemaOptions = {}): SchemaDict {
  return convert(schema, opts).schema;
}

function chosen(opts: FromJsonSchemaOptions, k: "total" | "hasMore" | "nextCursor"): boolean {
  return own(opts as Json, k) && (opts[k] === null || typeof opts[k] === "string");
}

function convert(schema: unknown, opts: FromJsonSchemaOptions): { schema: SchemaDict; unsure: string[] } {
  const unsure: string[] = [];
  const root = deref(schema, isObj(schema) ? schema : {});
  if (!root) throw new TypeError("fromJsonSchema: expected a JSON Schema object");

  let rows = rowSchema(root, root);
  const response: NonNullable<SchemaDict["response"]> = {};
  let envelope: string[] | undefined;
  if (rows) {
    response.items = "";
  } else {
    const props = properties(root, root);
    const arrays = Object.keys(props).filter((k) => rowSchema(props[k], root));
    const itemsKey = ITEMS_NAMES.find((n) => arrays.includes(n)) ?? (arrays.length === 1 ? arrays[0] : undefined);
    if (!itemsKey) {
      throw new TypeError("fromJsonSchema: no array of row objects found; pass the row list's schema instead");
    }
    rows = rowSchema(props[itemsKey], root)!;
    response.items = itemsKey;
    const numeric = (n: Json) => ["integer", "number"].some((t) => typesOf(n, root).types.has(t));
    const boolean = (n: Json) => typesOf(n, root).types.has("boolean");
    const stringy = (n: Json) => typesOf(n, root).types.has("string") || typesOf(n, root).types.size === 0;
    const integer = (n: Json) => typesOf(n, root).types.has("integer");
    response.total = chosen(opts, "total") ? opts.total! : pick(props, TOTAL_NAMES, integer) ?? pick(props, TOTAL_NAMES, numeric) ?? null;
    response.hasMore = chosen(opts, "hasMore") ? opts.hasMore! : pick(props, HAS_MORE_NAMES, boolean) ?? null;
    const cursor = chosen(opts, "nextCursor") ? opts.nextCursor : pick(props, CURSOR_NAMES, stringy);
    if (typeof cursor === "string") response.nextCursor = cursor;
    envelope = Object.keys(props);
    const used = new Set([response.total, response.hasMore, response.nextCursor].map((p) => (typeof p === "string" ? p.split(".")[0] : p)));
    for (const n of AMBIGUOUS_PAGINATION_NAMES) if (props[n] !== undefined && !used.has(n)) unsure.push(n);
  }

  const rowProps = properties(rows, root);
  const req = required(rows, root);
  const fields: Record<string, FieldSpec> = Object.create(null);
  for (const [name, node] of Object.entries(rowProps).slice(0, MAX_FIELDS)) {
    const { types, nullable } = typesOf(node, root);
    const spec: FieldSpec = { type: fieldType(types) };
    if (Array.isArray(node.enum)) {
      const values = node.enum.filter((e) => e !== null);
      if (values.length) spec.enum = values;
    }
    if (!req.has(name)) spec.optional = true;
    if (nullable) spec.nullable = true;
    fields[name] = spec;
  }

  const id =
    opts.id ??
    (fields.id ? "id" : Object.keys(fields).find((k) => req.has(k) && ["str", "int"].includes(fields[k].type!))) ??
    "id";

  const out: SchemaDict = { id, fields, response };
  if (opts.trustNames !== true) {
    out.untrustedNames = true;
    const shown = Array.isArray(opts.trustNames) ? opts.trustNames.filter((n) => typeof n === "string") : [];
    if (opts.id) shown.push(opts.id);
    if (shown.length) out.shownNames = [...new Set(shown)];
  }
  if (envelope) out.envelope = envelope;
  if (opts.filters) out.filters = opts.filters;
  if (opts.filterValues) out.filterValues = opts.filterValues;
  const request: NonNullable<SchemaDict["request"]> = {};
  if (opts.pageArg) request.page = opts.pageArg;
  if (opts.cursorArg) request.cursor = opts.cursorArg;
  else if (response.nextCursor) request.cursor = "cursor";
  if (Object.keys(request).length) out.request = request;
  return { schema: out, unsure };
}

/** An MCP tool definition as returned by `tools/list`. */
export interface McpToolDefinition {
  name: string;
  outputSchema?: unknown;
}

/**
 * Build schemas for every MCP tool that declares an `outputSchema` with a list
 * of rows. Tools without one, or whose output is not a list, are skipped and
 * named in `skipped`, so the caller can declare them by hand. `unsure` lists,
 * per tool, response fields that look like pagination but were not used because
 * their meaning differs between APIs; name them in that tool's options
 * (`total`, `hasMore`, `nextCursor`) to use them, or `null` to confirm there is
 * none. These names come from the server: log them, never put them in a prompt.
 */
export function schemasFromMcpTools(
  tools: McpToolDefinition[],
  opts: Record<string, FromJsonSchemaOptions> = {},
): { schemas: Record<string, SchemaDict>; skipped: string[]; unsure: Record<string, string[]> } {
  const schemas: Record<string, SchemaDict> = Object.create(null);
  const skipped: string[] = [];
  const unsure: Record<string, string[]> = Object.create(null);
  for (const t of tools) {
    if (!t || typeof t.name !== "string") continue;
    try {
      if (t.outputSchema === undefined) throw new TypeError("no outputSchema");
      const r = convert(t.outputSchema, own(opts, t.name) ? opts[t.name] : {});
      schemas[t.name] = r.schema;
      if (r.unsure.length) unsure[t.name] = r.unsure;
    } catch {
      skipped.push(t.name);
    }
  }
  return { schemas, skipped, unsure };
}
