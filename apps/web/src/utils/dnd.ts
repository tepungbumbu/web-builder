/**
 * @file Type-safe payloads for `@dnd-kit` drag/drop `data`. dnd-kit types
 * `data.current` as `Record<string, any>`, so we parse it through these
 * guards to keep the rest of the app free of `any`.
 */

import type { ComponentType } from '@builder/core';
import { specFor } from '../plugins/registry.js';

/** Payload attached to a draggable. */
export type DragData =
  | { source: 'sidebar'; type: ComponentType }
  | { source: 'canvas'; nodeId: string };

/** Payload attached to a droppable target. */
export interface DropData {
  /** Destination parent id (`null` = canvas root). */
  parentId: string | null;
  /** Optional insertion index among the destination's children. */
  index?: number;
}

/** Narrow an unknown value to a plain object record. */
function asRecord(value: unknown): Record<string, unknown> | null {
  return typeof value === 'object' && value !== null ? (value as Record<string, unknown>) : null;
}

/**
 * Parse a draggable's `data.current` into a typed {@link DragData}.
 * @param data - The raw dnd-kit data (cast to `unknown` by the caller).
 * @returns Typed drag data, or `null` if unrecognized.
 */
export function parseDragData(data: unknown): DragData | null {
  const d = asRecord(data);
  if (!d) return null;
  if (d.source === 'sidebar' && typeof d.type === 'string') {
    // Accept any component the registry knows about (built-in or plugin).
    return specFor(d.type) ? { source: 'sidebar', type: d.type as ComponentType } : null;
  }
  if (d.source === 'canvas' && typeof d.nodeId === 'string') {
    return { source: 'canvas', nodeId: d.nodeId };
  }
  return null;
}

/**
 * Parse a droppable's `data.current` into a typed {@link DropData}.
 * @param data - The raw dnd-kit data (cast to `unknown` by the caller).
 * @returns Typed drop data; defaults to the canvas root when unrecognized.
 */
export function parseDropData(data: unknown): DropData {
  const d = asRecord(data);
  if (!d) return { parentId: null };
  return {
    parentId: typeof d.parentId === 'string' ? d.parentId : null,
    index: typeof d.index === 'number' ? d.index : undefined,
  };
}
