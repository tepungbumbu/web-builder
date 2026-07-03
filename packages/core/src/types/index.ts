/**
 * @file Core domain types shared across the builder.
 */

import type { Breakpoint, ComponentType } from '../constants/index.js';

/** A flat map of CSS property → value. */
export type StyleMap = Record<string, string | number>;

/**
 * A value that may differ per breakpoint. Mirrors the spec's
 * `ResponsiveValue<T>`; any omitted breakpoint falls back per the resolution
 * cascade in `resolveStyles`.
 */
export type ResponsiveValue<T> = Partial<Record<Breakpoint, T>>;

/**
 * Per-breakpoint style overrides layered on top of a node's base `styles`.
 * `desktop` is intentionally excluded here because base `styles` *is* the
 * desktop layer (keeps Phase 1 documents valid without migration).
 */
export type ResponsiveStyles = Partial<Record<Exclude<Breakpoint, 'desktop'>, StyleMap>>;

/**
 * A single node in the normalized component tree.
 *
 * The tree is stored flat (a `Record<id, ComponentNode>`) rather than nested.
 * Parent/child relationships are expressed by reference (`parentId` /
 * `childIds`) so that any node can be looked up, moved, or updated in O(1)
 * without walking a nested structure. This is design principle #2
 * (normalized state) from the architecture spec.
 */
export interface ComponentNode {
  /** UUID v4, unique within a document. */
  id: string;
  /** Discriminates which React component renders this node. */
  type: ComponentType;
  /** Content-level, component-specific data (e.g. text, href, src). */
  props: Record<string, unknown>;
  /**
   * Base (desktop) inline CSS declarations applied to the rendered element.
   * Breakpoint-specific overrides live in {@link ComponentNode.responsive}.
   */
  styles: StyleMap;
  /**
   * Optional per-breakpoint style overrides (`tablet`/`mobile`). Absent on
   * Phase 1 documents, which are treated as desktop-only.
   */
  responsive?: ResponsiveStyles;
  /** `id` of the parent node, or `null` when mounted at the canvas root. */
  parentId: string | null;
  /** Ordered `id`s of direct children (empty for leaf nodes). */
  childIds: string[];
  /** Position among siblings; kept in sync with the parent's `childIds`. */
  order: number;
}

/**
 * A serializable editor document: the full flat node map plus the ordered
 * list of root-level node ids. This is the unit persisted to localStorage
 * and exported/imported as JSON.
 */
export interface BuilderDocument {
  /** Schema version, for forward-compatible migrations. */
  version: 1;
  /** Flat lookup of every node by id. */
  nodes: Record<string, ComponentNode>;
  /** Ordered ids of nodes whose `parentId` is `null`. */
  rootIds: string[];
}
