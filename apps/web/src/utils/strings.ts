/**
 * @file Small helpers for coercing loosely-typed `props` values to strings.
 * Node `props` are `Record<string, unknown>`, so naive `String(value)` could
 * produce `"[object Object]"`. These helpers coerce only primitives.
 */

/**
 * Coerce a prop value to a display string, treating non-primitives as empty.
 *
 * @param value - An arbitrary prop value.
 * @returns The string/number rendered as text, or `''` for anything else.
 */
export function asText(value: unknown): string {
  if (typeof value === 'string') return value;
  if (typeof value === 'number' || typeof value === 'boolean') return String(value);
  return '';
}

/**
 * Coerce a prop value to a positive integer within `[min, max]`.
 *
 * @param value - An arbitrary prop value.
 * @param fallback - Value used when `value` is not a finite number.
 * @param min - Lower bound (inclusive).
 * @param max - Upper bound (inclusive).
 */
export function asClampedInt(value: unknown, fallback: number, min: number, max: number): number {
  const n = typeof value === 'number' ? value : Number(value);
  if (!Number.isFinite(n)) return fallback;
  return Math.min(max, Math.max(min, Math.round(n)));
}
