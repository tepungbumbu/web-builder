/**
 * @file QG3 "Selection" tests — click select, multi-select, deselect, and
 * delete-selected — at the store level.
 */

import { describe, it, expect } from 'vitest';
import { useEditorStore } from '../stores/editorStore.js';

const store = () => useEditorStore.getState();

describe('Selection', () => {
  it('selects on click', () => {
    const id = store().addComponent('Heading', null);
    store().selectComponent(id);
    expect(store().selectedId).toBe(id);
    expect(store().selectedIds).toEqual([id]);
  });

  it('multi-selects with Cmd+Click (toggle)', () => {
    const a = store().addComponent('Text', null);
    const b = store().addComponent('Text', null);
    store().selectComponent(a);
    store().selectComponent(b, 'toggle');
    expect(store().selectedIds).toEqual([a, b]);
    // Toggling an already-selected node removes it.
    store().selectComponent(a, 'toggle');
    expect(store().selectedIds).toEqual([b]);
  });

  it('range-selects with Shift+Click', () => {
    const a = store().addComponent('Text', null);
    const b = store().addComponent('Text', null);
    const c = store().addComponent('Text', null);
    store().selectComponent(a);
    store().selectComponent(c, 'range');
    expect(store().selectedIds).toEqual([a, b, c]);
  });

  it('selects all siblings', () => {
    const a = store().addComponent('Text', null);
    const b = store().addComponent('Text', null);
    store().selectComponent(a);
    store().selectAll();
    expect(new Set(store().selectedIds)).toEqual(new Set([a, b]));
  });

  it('deselects with Escape (null selection)', () => {
    const id = store().addComponent('Text', null);
    store().selectComponent(id);
    store().selectComponent(null);
    expect(store().selectedId).toBeNull();
    expect(store().selectedIds).toEqual([]);
  });

  it('deletes all selected components', () => {
    const a = store().addComponent('Text', null);
    const b = store().addComponent('Text', null);
    store().selectComponent(a);
    store().selectComponent(b, 'toggle');
    store().deleteSelected();
    expect(store().document.nodes[a]).toBeUndefined();
    expect(store().document.nodes[b]).toBeUndefined();
    expect(store().selectedIds).toEqual([]);
  });
});
