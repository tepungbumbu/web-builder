/**
 * @file Unit tests for the editor store's normalized-tree mutations.
 */

import { describe, it, expect } from 'vitest';
import type { ComponentNode } from '@builder/core';
import { useEditorStore } from '../stores/editorStore.js';

const store = () => useEditorStore.getState();

/** Fetch a node by id, asserting it exists (tests know it does). */
function node(id: string): ComponentNode {
  const n = store().document.nodes[id];
  if (!n) throw new Error(`node ${id} not found`);
  return n;
}

describe('Editor Store', () => {
  it('adds component to root', () => {
    const id = store().addComponent('Heading', null);
    expect(store().document.rootIds).toEqual([id]);
    expect(node(id).type).toBe('Heading');
    expect(node(id).parentId).toBeNull();
  });

  it('adds component inside container', () => {
    const containerId = store().addComponent('Container', null);
    const childId = store().addComponent('Text', containerId);
    expect(node(containerId).childIds).toEqual([childId]);
    expect(node(childId).parentId).toBe(containerId);
    expect(store().document.rootIds).toEqual([containerId]);
  });

  it('moves component between containers', () => {
    const a = store().addComponent('Container', null);
    const b = store().addComponent('Container', null);
    const child = store().addComponent('Button', a);
    store().moveComponent(child, b);
    expect(node(a).childIds).toEqual([]);
    expect(node(b).childIds).toEqual([child]);
    expect(node(child).parentId).toBe(b);
  });

  it('updates component styles', () => {
    const id = store().addComponent('Text', null);
    store().updateComponent(id, { styles: { color: '#ff0000' } });
    expect(node(id).styles.color).toBe('#ff0000');
  });

  it('deletes component and removes its subtree', () => {
    const container = store().addComponent('Container', null);
    const child = store().addComponent('Text', container);
    store().deleteComponent(container);
    const doc = store().document;
    expect(doc.nodes[container]).toBeUndefined();
    expect(doc.nodes[child]).toBeUndefined();
    expect(doc.rootIds).toEqual([]);
  });

  it('selects component by id and clears selection on delete', () => {
    const id = store().addComponent('Button', null);
    store().selectComponent(id);
    expect(store().selectedId).toBe(id);
    store().deleteComponent(id);
    expect(store().selectedId).toBeNull();
  });

  it('reindexes sibling order after insertion at index', () => {
    const container = store().addComponent('Container', null);
    const first = store().addComponent('Text', container);
    const third = store().addComponent('Text', container);
    // Insert between the two existing children.
    store().addComponent('Button', container, 1);
    const childIds = node(container).childIds;
    expect(childIds[0]).toBe(first);
    expect(childIds[2]).toBe(third);
    expect(node(childIds[1]!).type).toBe('Button');
    // Orders match array positions.
    childIds.forEach((cid, i) => expect(node(cid).order).toBe(i));
  });

  it('prevents moving a container into its own descendant', () => {
    const outer = store().addComponent('Container', null);
    const inner = store().addComponent('Container', outer);
    store().moveComponent(outer, inner);
    // No-op: outer stays at root, inner stays inside outer.
    expect(store().document.rootIds).toEqual([outer]);
    expect(node(outer).childIds).toEqual([inner]);
  });
});
