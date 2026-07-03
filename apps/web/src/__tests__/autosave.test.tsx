/**
 * @file Tests for the useAutosave hook: hydration on mount and debounced
 * persistence after document changes.
 */

import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { renderHook, act } from '@testing-library/react';
import { STORAGE_KEY } from '@builder/core';
import { useEditorStore } from '../stores/editorStore.js';
import { useAutosave } from '../hooks/useAutosave.js';
import { createNode } from '../utils/componentDefaults.js';
import { addNode, createEmptyDocument } from '../utils/tree.js';

describe('useAutosave', () => {
  beforeEach(() => {
    vi.useFakeTimers();
  });
  afterEach(() => {
    vi.useRealTimers();
  });

  it('hydrates the store from localStorage on mount', () => {
    const doc = addNode(createEmptyDocument(), createNode('Heading', null));
    localStorage.setItem(STORAGE_KEY, JSON.stringify(doc));
    renderHook(() => useAutosave());
    expect(useEditorStore.getState().document.rootIds).toEqual(doc.rootIds);
  });

  it('debounces saving document changes back to localStorage', () => {
    renderHook(() => useAutosave());
    act(() => {
      useEditorStore.getState().addComponent('Text', null);
    });
    // Not yet written before the debounce elapses.
    localStorage.removeItem(STORAGE_KEY);
    act(() => {
      vi.advanceTimersByTime(2000);
    });
    expect(localStorage.getItem(STORAGE_KEY)).not.toBeNull();
  });
});
