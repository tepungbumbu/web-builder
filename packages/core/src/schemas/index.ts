/**
 * @file Zod schemas that validate builder data at trust boundaries
 * (JSON import, localStorage hydration). The static TypeScript types in
 * `../types` are the source of truth; these schemas mirror them at runtime.
 */

import { z } from 'zod';
import { COMPONENT_TYPES } from '../constants/index.js';

/** Runtime validator for {@link ComponentType}. */
export const componentTypeSchema = z.enum(COMPONENT_TYPES);

/** Runtime validator for a flat CSS style map. */
const styleMapSchema = z.record(z.union([z.string(), z.number()]));

/** Runtime validator for a single {@link ComponentNode}. */
export const componentNodeSchema = z.object({
  id: z.string().uuid(),
  type: componentTypeSchema,
  props: z.record(z.unknown()),
  styles: styleMapSchema,
  responsive: z
    .object({ tablet: styleMapSchema.optional(), mobile: styleMapSchema.optional() })
    .optional(),
  parentId: z.string().uuid().nullable(),
  childIds: z.array(z.string().uuid()),
  order: z.number().int().nonnegative(),
});

/** Runtime validator for a full {@link BuilderDocument}. */
export const builderDocumentSchema = z.object({
  version: z.literal(1),
  nodes: z.record(componentNodeSchema),
  rootIds: z.array(z.string().uuid()),
});

/**
 * Parse and validate an unknown value (e.g. from `JSON.parse`) as a
 * {@link BuilderDocument}. Returns `null` on any validation failure so
 * callers can fall back to an empty document rather than throwing.
 *
 * @param value - Untrusted, already-parsed JSON value.
 * @returns A validated document, or `null` if invalid.
 */
export function safeParseDocument(value: unknown) {
  const result = builderDocumentSchema.safeParse(value);
  return result.success ? result.data : null;
}
