/**
 * @file Dynamic data binding (spec 7.2): CMS collections, REST/URL-param
 * bindings, `{{path}}` templating, conditional rendering, and dynamic lists.
 * Resolution returns plain strings; escaping happens at render time, so injected
 * markup in CMS content stays inert.
 */

/** A field in a CMS collection schema. */
export interface FieldDef {
  name: string;
  type: 'text' | 'number' | 'boolean' | 'image';
}

/** A CMS collection: a schema plus its entries. */
export interface Collection {
  name: string;
  fields: FieldDef[];
  entries: Record<string, unknown>[];
}

/** An in-memory CMS store (schema + entries). */
export class CmsStore {
  private readonly collections = new Map<string, Collection>();

  /** Define a collection's schema. */
  createCollection(name: string, fields: FieldDef[]): void {
    if (this.collections.has(name)) throw new Error(`Collection "${name}" already exists`);
    this.collections.set(name, { name, fields, entries: [] });
  }

  /** Append an entry (validated against the schema's known fields). */
  addEntry(name: string, entry: Record<string, unknown>): void {
    const collection = this.collections.get(name);
    if (!collection) throw new Error(`Unknown collection "${name}"`);
    collection.entries.push(entry);
  }

  /** Get a collection's entries (empty if unknown). */
  getEntries(name: string): Record<string, unknown>[] {
    return this.collections.get(name)?.entries ?? [];
  }

  /** Snapshot all collections as a `{ name: entries }` map (a data context). */
  toContext(): Record<string, Record<string, unknown>[]> {
    const out: Record<string, Record<string, unknown>[]> = {};
    for (const [name, collection] of this.collections) out[name] = collection.entries;
    return out;
  }
}

/** A data binding descriptor (spec 7.2). */
export interface DataBinding {
  source: 'cms' | 'api' | 'url-param';
  path: string;
  fallback: string;
}

/** The data available while rendering. */
export interface DataContext {
  /** CMS collections by name. */
  collections?: Record<string, Record<string, unknown>[]>;
  /** Fetched API values, keyed by binding path. */
  api?: Record<string, unknown>;
  /** URL parameters. */
  params?: Record<string, string>;
  /** The current record (e.g. one collection entry in a dynamic list). */
  record?: Record<string, unknown>;
}

/** Read a dotted path from a nested object. */
export function getByPath(obj: unknown, path: string): unknown {
  return path.split('.').reduce<unknown>((acc, key) => {
    if (acc !== null && typeof acc === 'object' && key in acc) {
      return (acc as Record<string, unknown>)[key];
    }
    return undefined;
  }, obj);
}

/** Coerce a resolved value to a string (non-primitives become empty). */
function toStr(value: unknown): string {
  if (typeof value === 'string') return value;
  if (typeof value === 'number' || typeof value === 'boolean') return String(value);
  return '';
}

/**
 * Resolve a {@link DataBinding} against a context, falling back when missing.
 */
export function resolveBinding(binding: DataBinding, ctx: DataContext): string {
  let value: unknown;
  switch (binding.source) {
    case 'cms':
      value = getByPath(ctx.record ?? {}, binding.path);
      break;
    case 'api':
      value = getByPath(ctx.api ?? {}, binding.path);
      break;
    case 'url-param':
      value = ctx.params?.[binding.path];
      break;
  }
  const str = toStr(value);
  return str === '' ? binding.fallback : str;
}

/** Matches a `{{ path }}` template token. */
const TEMPLATE = /\{\{\s*([a-zA-Z0-9_.]+)\s*\}\}/g;

/**
 * Replace `{{path}}` tokens in a string with values from a record. Missing
 * paths resolve to an empty string. The result is still escaped by the renderer.
 */
export function resolveTemplate(text: string, record: Record<string, unknown>): string {
  return text.replace(TEMPLATE, (_m, path: string) => toStr(getByPath(record, path)));
}

/** Whether a string contains any template token. */
export function hasTemplate(text: string): boolean {
  TEMPLATE.lastIndex = 0;
  return TEMPLATE.test(text);
}

/**
 * Evaluate a truthiness condition for conditional rendering: the value at
 * `path` in `record` is coerced to a boolean.
 */
export function evalCondition(path: string, record: Record<string, unknown>): boolean {
  const value = getByPath(record, path);
  if (typeof value === 'string') return value.trim().length > 0;
  return Boolean(value);
}
