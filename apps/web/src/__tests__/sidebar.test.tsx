/**
 * @file Tests for the Sidebar palette: renders all blocks, filters on search.
 */

import { describe, it, expect } from 'vitest';
import { render, screen, fireEvent } from '@testing-library/react';
import { DndContext } from '@dnd-kit/core';
import { Sidebar } from '../components/Sidebar.js';

/** Sidebar blocks use useDraggable, which requires a DndContext. */
function renderSidebar() {
  return render(
    <DndContext>
      <Sidebar />
    </DndContext>,
  );
}

describe('Sidebar', () => {
  it('renders all five component blocks', () => {
    renderSidebar();
    for (const type of ['Container', 'Heading', 'Text', 'Button', 'Image']) {
      expect(document.querySelector(`[data-block="${type}"]`)).toBeInTheDocument();
    }
  });

  it('filters blocks by search query', () => {
    renderSidebar();
    const search = document.querySelector('[data-component-search]')!;
    fireEvent.change(search, { target: { value: 'button' } });
    expect(document.querySelector('[data-block="Button"]')).toBeInTheDocument();
    expect(document.querySelector('[data-block="Heading"]')).not.toBeInTheDocument();
  });

  it('shows an empty message when nothing matches', () => {
    renderSidebar();
    const search = document.querySelector('[data-component-search]')!;
    fireEvent.change(search, { target: { value: 'zzzzz' } });
    expect(screen.getByText(/no components match/i)).toBeInTheDocument();
  });
});
