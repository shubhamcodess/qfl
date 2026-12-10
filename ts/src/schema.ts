/** Declared output schemas for tools (see SPEC.md §1.1). */

export type FieldType = "str" | "num" | "int" | "bool" | "any";

export interface FieldSpec {
  type?: FieldType;
  enum?: unknown[];
}

export interface SchemaDict {
  id?: string;
  fields?: Record<string, FieldSpec>;
  filters?: string[];
  envelope?: string[];
}

export const DEFAULT_ENVELOPE = ["items", "page", "has_more", "total_count"];

export class ToolSchema {
  readonly id: string;
  readonly fields: Record<string, FieldSpec>;
  readonly filters: string[];
  readonly envelope: string[];

  constructor(d: SchemaDict = {}) {
    this.id = d.id ?? "id";
    this.fields = { ...(d.fields ?? {}) };
    this.filters = d.filters ?? [];
    this.envelope = d.envelope ?? DEFAULT_ENVELOPE;
  }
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
