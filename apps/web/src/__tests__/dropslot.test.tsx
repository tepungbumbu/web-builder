/**
 * @file Tests for drop-slot interleaving: N children produce N+1 indexed
 * slots at the canvas root, enabling drop-at-specific-index.
 */

import { describe, it, expect } from 'vitest';
import { render } from '@testing-library/react';
import { DndContext } from '@dnd-kit/core';
import { useEditorStore } from '../stores/editorStore.js';
import { parseDropData } from '../utils/dnd.js';
import { Canvas } from '../components/Canvas.js';

const store = () => useEditorStore.getState();

describe('DropSlot interleaving', () => {
  it('renders N+1 slots for N root children', () => {
    store().addComponent('Heading', null);
    store().addComponent('Text', null);
    render(
      <DndContext>
        <Canvas />
      </DndContext>,
    );
    const slots = document.querySelectorAll('[data-drop-slot]');
    expect(slots).toHaveLength(3); // before, between, after
    expect(slots[0]?.getAttribute('data-drop-slot')).toBe('0');
    expect(slots[2]?.getAttribute('data-drop-slot')).toBe('2');
    expect(slots[0]?.getAttribute('data-drop-parent')).toBe('root');
  });

  it('parseDropData extracts parentId and index from droppable data', () => {
    expect(parseDropData({ parentId: 'abc', index: 2 })).toEqual({ parentId: 'abc', index: 2 });
    expect(parseDropData({ parentId: null })).toEqual({ parentId: null, index: undefined });
    expect(parseDropData(undefined)).toEqual({ parentId: null });
  });
});
