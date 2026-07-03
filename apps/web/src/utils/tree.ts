/**
 * @file Pure, side-effect-free operations on a normalized {@link BuilderDocument}.
 *
 * Keeping tree mutations here (rather than inside the Zustand store) makes
 * them trivially unit-testable and keeps the store a thin wrapper. Every
 * function returns a new document; inputs are never mutated.
 */

import type {
  Breakpoint,
  BuilderDocument,
  ComponentNode,
  ComponentType,
  StyleMap,
} from '@builder/core';
import { CONTAINER_TYPES } from '@builder/core';

/** @returns An empty document with no nodes. */
export function createEmptyDocument(): BuilderDocument {
  return { version: 1, nodes: {}, rootIds: [] };
}

/**
 * @param type - Component type to test.
 * @returns `true` if the type may contain children (a valid drop target).
 */
export function isContainerType(type: ComponentType): boolean {
  return CONTAINER_TYPES.has(type);
}

/**
 * Return the ordered sibling id list for a given parent.
 * @param doc - Source document.
 * @param parentId - Parent node id, or `null` for the canvas root.
 */
function siblingIds(doc: BuilderDocument, parentId: string | null): string[] {
  return parentId === null ? doc.rootIds : (doc.nodes[parentId]?.childIds ?? []);
}

/**
 * Write an ordered sibling list back into a document, rebuilding the affected
 * nodes' `order` fields to match array position.
 */
function withSiblings(
  doc: BuilderDocument,
  parentId: string | null,
  ids: string[],
): BuilderDocument {
  const nodes = { ...doc.nodes };
  ids.forEach((id, index) => {
    const node = nodes[id];
    if (node) nodes[id] = { ...node, order: index, parentId };
  });
  if (parentId === null) {
    return { ...doc, nodes, rootIds: ids };
  }
  const parent = nodes[parentId];
  if (!parent) return { ...doc, nodes };
  nodes[parentId] = { ...parent, childIds: ids };
  return { ...doc, nodes };
}

/**
 * Insert a brand-new node into the document.
 *
 * @param doc - Source document.
 * @param node - The node to add. Its `parentId`/`order` are authoritative for
 *   placement; `childIds` should be empty for a fresh node.
 * @param index - Optional insertion index among siblings; appended if omitted
 *   or out of range.
 * @returns A new document containing the node.
 */
export function addNode(
  doc: BuilderDocument,
  node: ComponentNode,
  index?: number,
): BuilderDocument {
  const withNode: BuilderDocument = {
    ...doc,
    nodes: { ...doc.nodes, [node.id]: node },
  };
  const ids = [...siblingIds(withNode, node.parentId)];
  const at = index === undefined || index < 0 || index > ids.length ? ids.length : index;
  ids.splice(at, 0, node.id);
  return withSiblings(withNode, node.parentId, ids);
}

/**
 * Move an existing node to a new parent and/or position.
 *
 * Guards against cycles: moving a node into its own subtree is a no-op.
 *
 * @param doc - Source document.
 * @param id - Id of the node to move.
 * @param newParentId - Destination parent id, or `null` for the root.
 * @param index - Destination index among the new siblings; appended if omitted.
 * @returns A new document with the node relocated (or the original on invalid move).
 */
export function moveNode(
  doc: BuilderDocument,
  id: string,
  newParentId: string | null,
  index?: number,
): BuilderDocument {
  const node = doc.nodes[id];
  if (!node) return doc;
  if (id === newParentId) return doc;
  if (newParentId !== null && isDescendant(doc, newParentId, id)) return doc;

  // Detach from current parent.
  const detachedIds = siblingIds(doc, node.parentId).filter((sid) => sid !== id);
  let next = withSiblings(doc, node.parentId, detachedIds);

  // Attach to new parent.
  const targetIds = [...siblingIds(next, newParentId)];
  const at = index === undefined || index < 0 || index > targetIds.length ? targetIds.length : index;
  targetIds.splice(at, 0, id);
  next = withSiblings(next, newParentId, targetIds);
  return next;
}

/**
 * @returns `true` if `maybeChildId` lives anywhere in the subtree of `ancestorId`.
 */
export function isDescendant(
  doc: BuilderDocument,
  maybeChildId: string,
  ancestorId: string,
): boolean {
  let current = doc.nodes[maybeChildId]?.parentId ?? null;
  while (current !== null) {
    if (current === ancestorId) return true;
    current = doc.nodes[current]?.parentId ?? null;
  }
  return false;
}

/**
 * Shallow-merge new `props` and/or `styles` into a node.
 *
 * @param doc - Source document.
 * @param id - Id of the node to update.
 * @param patch - Partial `props`/`styles` to merge in.
 * @returns A new document with the node updated (or original if not found).
 */
export function updateNode(
  doc: BuilderDocument,
  id: string,
  patch: { props?: Record<string, unknown>; styles?: Record<string, string | number> },
): BuilderDocument {
  const node = doc.nodes[id];
  if (!node) return doc;
  const updated: ComponentNode = {
    ...node,
    props: patch.props ? { ...node.props, ...patch.props } : node.props,
    styles: patch.styles ? { ...node.styles, ...patch.styles } : node.styles,
  };
  return { ...doc, nodes: { ...doc.nodes, [id]: updated } };
}

/**
 * Flatten the document to a depth-first list of node ids (root order). Used for
 * range selection (Shift+Click) and "select all".
 *
 * @param doc - Source document.
 * @returns Every node id in visual/DFS order.
 */
export function flattenIds(doc: BuilderDocument): string[] {
  const out: string[] = [];
  const walk = (ids: string[]): void => {
    for (const id of ids) {
      out.push(id);
      const node = doc.nodes[id];
      if (node) walk(node.childIds);
    }
  };
  walk(doc.rootIds);
  return out;
}

/**
 * Merge a style patch into a node at a specific breakpoint.
 *
 * - `desktop` writes to the node's base `styles`.
 * - `tablet`/`mobile` write to `responsive[breakpoint]`.
 *
 * Passing an empty-string value for a key deletes that key at the breakpoint,
 * so a control can "unset" a responsive override and fall back to the cascade.
 *
 * @param doc - Source document.
 * @param id - Node id to update.
 * @param breakpoint - Which layer to write.
 * @param patch - Style properties to merge (empty string = delete key).
 * @returns A new document with the node updated (or original if not found).
 */
export function setNodeStyles(
  doc: BuilderDocument,
  id: string,
  breakpoint: Breakpoint,
  patch: StyleMap,
): BuilderDocument {
  const node = doc.nodes[id];
  if (!node) return doc;

  const applyPatch = (base: StyleMap): StyleMap => {
    const next: StyleMap = { ...base };
    for (const [prop, value] of Object.entries(patch)) {
      if (value === '') Reflect.deleteProperty(next, prop);
      else next[prop] = value;
    }
    return next;
  };

  let updated: ComponentNode;
  if (breakpoint === 'desktop') {
    updated = { ...node, styles: applyPatch(node.styles) };
  } else {
    const layer = applyPatch(node.responsive?.[breakpoint] ?? {});
    const responsive = { ...node.responsive };
    if (Object.keys(layer).length === 0) Reflect.deleteProperty(responsive, breakpoint);
    else responsive[breakpoint] = layer;
    updated = { ...node, responsive };
  }
  return { ...doc, nodes: { ...doc.nodes, [id]: updated } };
}

/**
 * Remove a node and its entire subtree from the document.
 *
 * @param doc - Source document.
 * @param id - Id of the node to delete.
 * @returns A new document without the node or any of its descendants.
 */
export function removeNode(doc: BuilderDocument, id: string): BuilderDocument {
  const node = doc.nodes[id];
  if (!node) return doc;

  // Collect the node and all descendants.
  const toRemove = new Set<string>();
  const stack = [id];
  while (stack.length > 0) {
    const cur = stack.pop();
    if (cur === undefined) break;
    toRemove.add(cur);
    for (const child of doc.nodes[cur]?.childIds ?? []) stack.push(child);
  }

  const nodes: Record<string, ComponentNode> = {};
  for (const [nid, n] of Object.entries(doc.nodes)) {
    if (!toRemove.has(nid)) nodes[nid] = n;
  }
  const detached = { ...doc, nodes };
  const remainingSiblings = siblingIds(detached, node.parentId).filter((sid) => sid !== id);
  return withSiblings(detached, node.parentId, remainingSiblings);
}
