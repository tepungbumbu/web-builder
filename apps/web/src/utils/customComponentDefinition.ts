/**
 * @file Builders for a custom component's saved definition: a `ClipboardData`
 * subtree, either captured from an existing canvas selection or a blank
 * starter layout for the "start blank" flow. Both funnel into the same
 * `pasteComponents` insertion path used for copy/paste.
 */

import { v4 as uuid } from 'uuid';
import type { BuilderDocument, ComponentNode } from '@builder/core';
import { serializeSelection, type ClipboardData } from './clipboard.js';

export type BlankLayoutKind = 'flex-row' | 'flex-column' | 'grid' | 'empty';

const BLANK_STYLES: Record<BlankLayoutKind, ComponentNode['styles']> = {
  'flex-row': {
    display: 'flex',
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: '16px',
    padding: '16px',
    minHeight: '80px',
  },
  'flex-column': { display: 'flex', flexDirection: 'column', gap: '12px', padding: '16px', minHeight: '80px' },
  grid: {
    display: 'grid',
    gridTemplateColumns: 'repeat(auto-fit, minmax(160px, 1fr))',
    gap: '16px',
    padding: '16px',
    minHeight: '80px',
  },
  empty: { padding: '16px', minHeight: '80px', border: '1px dashed #cbd5e1', borderRadius: '8px' },
};

/** Build a blank single-node definition for a starter layout kind. */
export function buildBlankDefinition(kind: BlankLayoutKind): ClipboardData {
  const node: ComponentNode = {
    id: uuid(),
    type: 'Container',
    props: { tag: 'div' },
    styles: BLANK_STYLES[kind],
    parentId: null,
    childIds: [],
    order: 0,
  };
  return { type: 'builder-components', version: '1.0', components: [node] };
}

/** Capture the given node (and its descendants) as a reusable definition. */
export function buildSelectionDefinition(doc: BuilderDocument, nodeId: string): ClipboardData {
  return serializeSelection(doc, [nodeId]);
}
