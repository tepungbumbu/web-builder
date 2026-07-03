/**
 * @file Copy/cut/paste + duplicate primitives (spec 3.2/3.3). These are pure
 * document transforms; the actual OS-clipboard I/O (and cross-tab fallback via
 * localStorage) lives in `clipboardIO`. Pasting always regenerates ids so a
 * pasted/duplicated subtree never collides with the source.
 */

import { z } from 'zod';
import { v4 as uuid } from 'uuid';
import type { BuilderDocument, ComponentNode } from '@builder/core';
import { componentNodeSchema } from '@builder/core';
import { addNode } from './tree.js';

/** Serialized clipboard payload (spec 3.2). */
export interface ClipboardData {
  type: 'builder-components';
  version: '1.0';
  /** Flat list of every node in the copied subtrees. */
  components: ComponentNode[];
}

/** Zod validator for {@link ClipboardData} (used for cross-tab paste safety). */
export const clipboardSchema = z.object({
  type: z.literal('builder-components'),
  version: z.literal('1.0'),
  components: z.array(componentNodeSchema),
});

/** Collect a node and all of its descendants into a flat list. */
function collectSubtree(doc: BuilderDocument, id: string): ComponentNode[] {
  const out: ComponentNode[] = [];
  const stack = [id];
  while (stack.length > 0) {
    const cur = stack.pop();
    if (cur === undefined) break;
    const node = doc.nodes[cur];
    if (!node) continue;
    out.push(node);
    for (const child of node.childIds) stack.push(child);
  }
  return out;
}

/**
 * Serialize the given selection (and each subtree) to {@link ClipboardData}.
 * Duplicate nodes (e.g. a selected child of a selected parent) are de-duped.
 *
 * @param doc - Source document.
 * @param ids - Ids of the selected roots to copy.
 */
export function serializeSelection(doc: BuilderDocument, ids: string[]): ClipboardData {
  const seen = new Set<string>();
  const components: ComponentNode[] = [];
  for (const id of ids) {
    for (const node of collectSubtree(doc, id)) {
      if (!seen.has(node.id)) {
        seen.add(node.id);
        components.push(node);
      }
    }
  }
  return { type: 'builder-components', version: '1.0', components };
}

/**
 * Validate an unknown value (e.g. parsed clipboard text) as {@link ClipboardData}.
 * @returns The validated payload, or `null` if invalid.
 */
export function validateClipboard(value: unknown): ClipboardData | null {
  const result = clipboardSchema.safeParse(value);
  return result.success ? (result.data) : null;
}

/**
 * Paste clipboard components into a target parent, regenerating all ids.
 *
 * @param doc - Document to paste into.
 * @param data - Validated clipboard payload.
 * @param targetParentId - Destination parent (`null` = canvas root).
 * @param index - Optional insertion index among the target's children.
 * @returns The new document and the ids of the newly-created top-level nodes.
 */
export function pasteComponents(
  doc: BuilderDocument,
  data: ClipboardData,
  targetParentId: string | null,
  index?: number,
): { doc: BuilderDocument; newRootIds: string[] } {
  const comps = data.components;
  const compSet = new Set(comps.map((c) => c.id));
  const idMap = new Map<string, string>();
  for (const c of comps) idMap.set(c.id, uuid());
  const map = (old: string): string => idMap.get(old) ?? old;

  // Nodes whose parent is outside the copied set are the paste roots.
  const rootOldIds = comps.filter((c) => c.parentId === null || !compSet.has(c.parentId));
  const rootNewIds = new Set(rootOldIds.map((c) => map(c.id)));

  const remapped: ComponentNode[] = comps.map((c) => ({
    ...structuredClone(c),
    id: map(c.id),
    childIds: c.childIds.filter((ch) => compSet.has(ch)).map(map),
    parentId: c.parentId !== null && compSet.has(c.parentId) ? map(c.parentId) : targetParentId,
  }));

  // Merge descendants directly; attach roots through addNode so sibling order
  // and `order` fields stay consistent.
  let next: BuilderDocument = { ...doc, nodes: { ...doc.nodes } };
  for (const node of remapped) {
    if (!rootNewIds.has(node.id)) next.nodes[node.id] = node;
  }
  let insertAt = index;
  for (const node of remapped) {
    if (rootNewIds.has(node.id)) {
      next = addNode(next, { ...node, parentId: targetParentId }, insertAt);
      if (insertAt !== undefined) insertAt += 1;
    }
  }
  return { doc: next, newRootIds: [...rootNewIds] };
}
