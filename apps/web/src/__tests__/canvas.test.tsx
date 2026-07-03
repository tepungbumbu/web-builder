/**
 * @file Tests for the Canvas: empty state, grid drop zone, and rendering of
 * root nodes. Drag mechanics are covered by store/tree unit tests; here we
 * verify the canvas surface and controls render correctly.
 */

import { describe, it, expect } from 'vitest';
import { render, screen, fireEvent } from '@testing-library/react';
import { DndContext } from '@dnd-kit/core';
import { useEditorStore } from '../stores/editorStore.js';
import { Canvas } from '../components/Canvas.js';

const store = () => useEditorStore.getState();

/** Canvas relies on a DndContext for its droppable; wrap it in tests. */
function renderCanvas() {
  return render(
    <DndContext>
      <Canvas />
    </DndContext>,
  );
}

describe('Canvas', () => {
  it('renders empty canvas with an empty-state hint', () => {
    renderCanvas();
    expect(screen.getByText(/drag a component from the left/i)).toBeInTheDocument();
    expect(document.querySelector('[data-canvas]')).toBeInTheDocument();
  });

  it('renders a dropped root component', () => {
    const id = store().addComponent('Heading', null);
    store().updateComponent(id, { props: { text: 'Welcome', level: 1 } });
    renderCanvas();
    expect(screen.getByText('Welcome')).toBeInTheDocument();
  });

  it('exposes device and zoom controls', () => {
    renderCanvas();
    expect(document.querySelector('[data-device="mobile"]')).toBeInTheDocument();
    expect(document.querySelector('[data-zoom="1.5"]')).toBeInTheDocument();
  });

  it('changes device preset when a device button is clicked', () => {
    renderCanvas();
    const mobile = document.querySelector('[data-device="mobile"]')!;
    fireEvent.click(mobile);
    expect(store().device).toBe('mobile');
  });

  it('clears selection when clicking empty canvas', () => {
    const id = store().addComponent('Heading', null);
    store().selectComponent(id);
    renderCanvas();
    fireEvent.click(document.querySelector('[data-canvas]')!);
    expect(store().selectedId).toBeNull();
  });
});
