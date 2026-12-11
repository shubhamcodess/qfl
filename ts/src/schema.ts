/** Declared output schemas for tools (see SPEC.md §1.1). */

export type FieldType = "str" | "num" | "int" | "bool" | "any";

export interface FieldSpec {
  type?: FieldType;
  enum?: unknown[];
  /** The field may be absent from a row. Absent rows are then not reported. */
  optional?: boolean;
  /** The field may be null. Null values are then not reported. */
  nullable?: boolean;
}

/**
 * Where the pagination envelope keeps each part of a response (SPEC.md §1.1).
 * Values are response keys, or dotted paths such as `meta.total`.
 */
export interface ResponseShape {
  /** The list of rows. Default `items`. Use `""` when the response itself is the list. */
  items?: string;
  /** The declared total number of rows. Default `total_count`. `null`: the response has none. */
  total?: string | null;
  /** Whether another page exists. Default `has_more`. `null`: the response has none. */
  hasMore?: string | null;
  /** The cursor for the next page, for cursor-paginated tools. No default. */
  nextCursor?: string;
}

/** Which request arguments select a page. */
export interface RequestShape {
  /** Page-number argument. Default `page`. */
  page?: string;
  /** Cursor argument, for cursor-paginated tools. No default. */
  cursor?: string;
}

export interface SchemaDict {
  id?: string;
  fields?: Record<string, FieldSpec>;
  filters?: string[];
  /**
   * Values a filter may take that are safe to show verbatim in the call label,
   * for example `{ status: ["paid", "unpaid"] }`. See SPEC.md §2.1.
   */
  filterValues?: Record<string, unknown[]>;
  /**
   * Top-level response keys that are expected. Defaults to the keys used by
   * `response` plus `page`. Any other top-level key is reported as undeclared.
   */
  envelope?: string[];
  response?: ResponseShape;
  request?: RequestShape;
  /**
   * True when the field names (and the id name) came from outside the client,
   * for example from an MCP server's `outputSchema`. The digest then shows each
   * such name as an opaque token, except the names listed in `shownNames`
   * (SPEC.md §2.1). `fromJsonSchema` sets this.
   */
  untrustedNames?: boolean;
  /** Names the client vouches for: shown verbatim even when `untrustedNames` is set. */
  shownNames?: string[];
}

export const DEFAULT_ENVELOPE = ["items", "page", "has_more", "total_count"];

const DEFAULT_RESPONSE: { items: string; total: string | null; hasMore: string | null } = {
  items: "items",
  total: "total_count",
  hasMore: "has_more",
};

export class ToolSchema {
  readonly id: string;
  readonly fields: Record<string, FieldSpec>;
  readonly filters: string[];
  readonly filterValues: Record<string, unknown[]>;
  readonly envelope: string[];
  readonly response: { items: string; total: string | null; hasMore: string | null; nextCursor?: string };
  readonly request: { page: string; cursor?: string };
  readonly untrustedNames: boolean;
  readonly shownNames: ReadonlySet<string>;

  constructor(d: SchemaDict = {}) {
    this.id = d.id ?? "id";
    this.fields = Object.assign(Object.create(null), d.fields ?? {});
    this.filters = d.filters ?? [];
    this.filterValues = Object.assign(Object.create(null), d.filterValues ?? {});
    this.response = { ...DEFAULT_RESPONSE, ...(d.response ?? {}) };
    this.request = { page: "page", ...(d.request ?? {}) };
    this.untrustedNames = d.untrustedNames === true;
    this.shownNames = new Set(Array.isArray(d.shownNames) ? d.shownNames.filter((n) => typeof n === "string") : []);
    if (d.envelope) {
      this.envelope = d.envelope;
    } else if (!d.response) {
      this.envelope = DEFAULT_ENVELOPE;
    } else {
      const r = this.response;
      const top = [r.items, r.total, r.hasMore, r.nextCursor]
        .filter((p): p is string => typeof p === "string" && p !== "")
        .map((p) => p.split(".")[0]);
      this.envelope = [...new Set([...top, "page"])];
    }
  }

  /** True when the tool pages with a cursor rather than a page number. */
  get cursorPaged(): boolean {
    return this.request.cursor !== undefined || this.response.nextCursor !== undefined;
  }
}

/** Read a dotted path (`meta.total`) from a response, using own properties only. */
export function readPath(obj: unknown, path: string): { found: boolean; value: unknown } {
  if (path === "") return { found: true, value: obj };
  let cur: unknown = obj;
  for (const part of path.split(".")) {
    if (cur === null || typeof cur !== "object" || !Object.prototype.hasOwnProperty.call(cur, part)) {
      return { found: false, value: undefined };
    }
    cur = (cur as Record<string, unknown>)[part];
  }
  return { found: true, value: cur };
}

export function matchesType(value: unknown, declared?: FieldType): boolean {
  if (declared === undefined) return true;
  switch (declared) {
    case "num":
      return typeof value === "number";
    case "int":
      return typeof value === "number" && Number.isInteger(value);
    case "str":
      return typeof value === "string";
    case "bool":
      return typeof value === "boolean";
    case "any":
      return true;
  }
}
