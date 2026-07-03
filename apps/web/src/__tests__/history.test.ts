/**
 * @file QG3 "History" tests — undo/redo, future clearing, batching, and the
 * history limit — plus the pure history module.
 */

import { describe, it, expect } from 'vitest';
import { useEditorStore } from '../stores/editorStore.js';
import {
  createHistory,
  commit,
  undo as histUndo,
  redo as histRedo,
  canUndo,
  canRedo,
} from '../utils/history.js';
import { createEmptyDocument, addNode } from '../utils/tree.js';
import { createNode } from '../utils/componentDefaults.js';

const store = () => useEditorStore.getState();
const count = () => Object.keys(store().document.nodes).length;

describe('History', () => {
  it('undoes last action', () => {
    store().addComponent('Heading', null);
    expect(count()).toBe(1);
    store().undo();
    expect(count()).toBe(0);
  });

  it('redoes undone action', () => {
    store().addComponent('Heading', null);
    store().undo();
    expect(count()).toBe(0);
    store().redo();
    expect(count()).toBe(1);
  });

  it('clears future on new action', () => {
    store().addComponent('Heading', null);
    store().undo();
    expect(store().future.length).toBe(1);
    store().addComponent('Text', null); // new action
    expect(store().future.length).toBe(0);
  });

  it('batches related commands into one undo step', () => {
    store().beginBatch();
    store().addComponent('Container', null);
    store().addComponent('Text', null);
    store().endBatch();
    expect(count()).toBe(2);
    // A single undo reverts the whole batch.
    store().undo();
    expect(count()).toBe(0);
  });

  it('limits history to the configured number of commands', () => {
    const limit = store().historyLimit; // 50
    for (let i = 0; i < limit + 10; i++) store().addComponent('Text', null);
    expect(store().past.length).toBe(limit);
  });
});

describe('history module', () => {
  it('commits, undoes, and redoes snapshots', () => {
    const empty = createEmptyDocument();
    const withNode = addNode(empty, createNode('Heading', null));
    let h = createHistory(empty);
    expect(canUndo(h)).toBe(false);

    h = commit(h, withNode);
    expect(h.present).toBe(withNode);
    expect(canUndo(h)).toBe(true);

    h = histUndo(h);
    expect(h.present).toBe(empty);
    expect(canRedo(h)).toBe(true);

    h = histRedo(h);
    expect(h.present).toBe(withNode);
  });

  it('enforces the limit', () => {
    let h = createHistory(createEmptyDocument(), 3);
    for (let i = 0; i < 6; i++) {
      h = commit(h, addNode(h.present, createNode('Text', null)));
    }
    expect(h.past.length).toBe(3);
  });
});
