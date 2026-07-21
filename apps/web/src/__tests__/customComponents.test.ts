/**
 * @file Custom component store tests: registering a saved subtree, inserting
 * it (with fresh ids) via `addCustomComponentInstance`, and removing it.
 */

import { describe, it, expect } from 'vitest';
import { useEditorStore } from '../stores/editorStore.js';
import { specFor } from '../plugins/registry.js';
import { buildBlankDefinition, buildSelectionDefinition } from '../utils/customComponentDefinition.js';

const store = () => useEditorStore.getState();

describe('Custom components', () => {
  it('registers a custom component so it resolves via the plugin registry', () => {
    const definition = buildBlankDefinition('flex-row');
    store().addCustomComponentEntry({ id: 'cc-1', name: 'Row Block', icon: '⬚', definition });

    expect(store().customComponents.some((c) => c.id === 'cc-1')).toBe(true);
    expect(specFor('custom/cc-1')?.label).toBe('Row Block');
    expect(specFor('custom/cc-1')?.category).toBe('Custom');
  });

  it('inserts a blank custom component as a fresh-id clone of its saved definition', () => {
    const definition = buildBlankDefinition('grid');
    store().addCustomComponentEntry({ id: 'cc-2', name: 'Grid Block', icon: '⬚', definition });

    const before = Object.keys(store().document.nodes).length;
    store().addCustomComponentInstance('cc-2', null);
    const nodes = Object.values(store().document.nodes);
    expect(nodes.length).toBe(before + 1);

    const inserted = nodes.find((n) => n.parentId === null && n.styles.display === 'grid');
    expect(inserted).toBeDefined();
    // Fresh id: never collides with the saved definition's original node id.
    expect(inserted?.id).not.toBe(definition.components[0]?.id);
  });

  it('captures a canvas selection (with its children) as a reusable definition', () => {
    const parentId = store().addComponent('Container', null);
    const childId = store().addComponent('Heading', parentId);

    const definition = buildSelectionDefinition(store().document, parentId);
    expect(definition.components.map((c) => c.id).sort()).toEqual([childId, parentId].sort());

    store().addCustomComponentEntry({ id: 'cc-3', name: 'Saved Block', icon: '⬚', definition });
    const before = Object.keys(store().document.nodes).length;
    store().addCustomComponentInstance('cc-3', null);
    // Cloning re-creates both the container and its child under fresh ids.
    expect(Object.keys(store().document.nodes).length).toBe(before + 2);
  });

  it('renames a custom component and re-registers its sidebar metadata', () => {
    const definition = buildBlankDefinition('flex-column');
    store().addCustomComponentEntry({ id: 'cc-5', name: 'Old Name', icon: '⬚', definition });

    store().updateCustomComponentEntry('cc-5', { name: 'New Name', icon: '🚀' });

    expect(store().customComponents.find((c) => c.id === 'cc-5')?.name).toBe('New Name');
    // Re-registering under the same `custom/{id}` type keeps drag-and-drop and
    // the sidebar block's spec lookup working after the rename.
    expect(specFor('custom/cc-5')?.label).toBe('New Name');
    expect(specFor('custom/cc-5')?.icon).toBe('🚀');
  });

  it('replaces a custom component\'s saved content without touching its name/icon', () => {
    const original = buildBlankDefinition('grid');
    store().addCustomComponentEntry({ id: 'cc-6', name: 'Swappable', icon: '⬚', definition: original });

    const replacement = buildBlankDefinition('flex-row');
    store().updateCustomComponentEntry('cc-6', { definition: replacement });

    const entry = store().customComponents.find((c) => c.id === 'cc-6');
    expect(entry?.name).toBe('Swappable');
    expect(entry?.definition).toBe(replacement);

    const before = Object.keys(store().document.nodes).length;
    store().addCustomComponentInstance('cc-6', null);
    const nodes = Object.values(store().document.nodes);
    expect(nodes.length).toBe(before + 1);
    // The instance now reflects the replacement definition, not the original.
    expect(nodes.some((n) => n.parentId === null && n.styles.flexDirection === 'row')).toBe(true);
  });

  it('unregisters a removed custom component', () => {
    const definition = buildBlankDefinition('empty');
    store().addCustomComponentEntry({ id: 'cc-4', name: 'Empty Block', icon: '⬚', definition });
    expect(specFor('custom/cc-4')).toBeDefined();

    store().removeCustomComponentEntry('cc-4');
    expect(store().customComponents.some((c) => c.id === 'cc-4')).toBe(false);
    expect(specFor('custom/cc-4')).toBeUndefined();
  });
});
