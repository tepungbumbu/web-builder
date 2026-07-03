/**
 * @file Integration tests for the global keyboard shortcuts hook (spec 3.4 /
 * QG3 accessibility: shortcuts must work without a mouse).
 */

import { describe, it, expect } from 'vitest';
import { renderHook } from '@testing-library/react';
import { useEditorStore } from '../stores/editorStore.js';
import { useKeyboardShortcuts } from '../hooks/useKeyboardShortcuts.js';

const store = () => useEditorStore.getState();
const count = () => Object.keys(store().document.nodes).length;

/** Dispatch a window keydown with the given key + modifiers. */
function press(key: string, opts: Partial<KeyboardEventInit> = {}) {
  window.dispatchEvent(new KeyboardEvent('keydown', { key, bubbles: true, cancelable: true, ...opts }));
}

describe('keyboard shortcuts', () => {
  it('deletes the selection with the Delete key', () => {
    renderHook(() => useKeyboardShortcuts());
    const id = store().addComponent('Heading', null);
    store().selectComponent(id);
    press('Delete');
    expect(store().document.nodes[id]).toBeUndefined();
  });

  it('deselects with Escape', () => {
    renderHook(() => useKeyboardShortcuts());
    const id = store().addComponent('Text', null);
    store().selectComponent(id);
    press('Escape');
    expect(store().selectedId).toBeNull();
  });

  it('undoes with Cmd+Z and redoes with Cmd+Shift+Z', () => {
    renderHook(() => useKeyboardShortcuts());
    store().addComponent('Text', null);
    expect(count()).toBe(1);
    press('z', { metaKey: true });
    expect(count()).toBe(0);
    press('z', { metaKey: true, shiftKey: true });
    expect(count()).toBe(1);
  });

  it('duplicates with Cmd+D', () => {
    renderHook(() => useKeyboardShortcuts());
    const id = store().addComponent('Button', null);
    store().selectComponent(id);
    press('d', { metaKey: true });
    expect(store().document.rootIds).toHaveLength(2);
  });

  it('nudges the selection with arrow keys', () => {
    renderHook(() => useKeyboardShortcuts());
    const id = store().addComponent('Text', null);
    store().selectComponent(id);
    press('ArrowRight', { shiftKey: true }); // +10px marginLeft
    expect(store().document.nodes[id]?.styles.marginLeft).toBe('10px');
    press('ArrowDown'); // +1px marginTop
    expect(store().document.nodes[id]?.styles.marginTop).toBe('1px');
  });
});
