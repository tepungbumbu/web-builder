/**
 * @file QG3 "Clipboard" tests — copy, paste, new-id generation, invalid-data
 * rejection — plus duplicate. Uses the localStorage clipboard fallback since
 * jsdom has no `navigator.clipboard`.
 */

import { describe, it, expect } from 'vitest';
import { useEditorStore } from '../stores/editorStore.js';
import {
  serializeSelection,
  pasteComponents,
  validateClipboard,
} from '../utils/clipboard.js';
import { createEmptyDocument, addNode } from '../utils/tree.js';
import { createNode } from '../utils/componentDefaults.js';

const store = () => useEditorStore.getState();
const count = () => Object.keys(store().document.nodes).length;

describe('Clipboard', () => {
  it('copies component(s) to the clipboard', async () => {
    const id = store().addComponent('Heading', null);
    store().selectComponent(id);
    await store().copySelected();
    const raw = localStorage.getItem('builder:clipboard:v1');
    expect(raw).not.toBeNull();
    const data = validateClipboard(JSON.parse(raw!));
    expect(data?.components).toHaveLength(1);
    expect(data?.components[0]?.type).toBe('Heading');
  });

  it('pastes component from clipboard', async () => {
    const id = store().addComponent('Text', null);
    store().selectComponent(id);
    await store().copySelected();
    store().selectComponent(null);
    await store().paste();
    expect(count()).toBe(2); // original + pasted
  });

  it('generates new IDs on paste', () => {
    const source = addNode(createEmptyDocument(), createNode('Button', null));
    const [originalId] = source.rootIds;
    const data = serializeSelection(source, source.rootIds);
    const { doc, newRootIds } = pasteComponents(source, data, null);
    expect(newRootIds[0]).not.toBe(originalId);
    expect(Object.keys(doc.nodes)).toHaveLength(2);
  });

  it('copies a subtree and regenerates every descendant id', () => {
    let doc = createEmptyDocument();
    const container = createNode('Container', null);
    doc = addNode(doc, container);
    const child = createNode('Text', container.id);
    doc = addNode(doc, child);

    const data = serializeSelection(doc, [container.id]);
    expect(data.components).toHaveLength(2);
    const { doc: pasted, newRootIds } = pasteComponents(doc, data, null);
    const newContainer = pasted.nodes[newRootIds[0]!];
    expect(newContainer?.childIds).toHaveLength(1);
    // The cloned child has a brand-new id, distinct from the source child.
    expect(newContainer?.childIds[0]).not.toBe(child.id);
  });

  it('rejects invalid clipboard data', () => {
    expect(validateClipboard({ type: 'something-else' })).toBeNull();
    expect(validateClipboard({ type: 'builder-components', version: '9.9', components: [] })).toBeNull();
    expect(validateClipboard('nonsense')).toBeNull();
  });

  it('paste is a no-op when the clipboard holds invalid data', async () => {
    localStorage.setItem('builder:clipboard:v1', '{"type":"bogus"}');
    store().addComponent('Text', null);
    const before = count();
    await store().paste();
    expect(count()).toBe(before);
  });
});

describe('Duplicate', () => {
  it('duplicates the selected component after the original with new ids', () => {
    const id = store().addComponent('Button', null);
    store().selectComponent(id);
    store().duplicateSelected();
    expect(store().document.rootIds).toHaveLength(2);
    // Selection moves to the new duplicate, which is not the original.
    expect(store().selectedId).not.toBe(id);
    expect(store().document.rootIds).toContain(id);
  });
});
