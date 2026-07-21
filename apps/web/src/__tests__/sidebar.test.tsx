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

  it('collapses to a slim rail and expands back', () => {
    const { container } = renderSidebar();
    expect(document.querySelector('[data-component-search]')).toBeInTheDocument();

    fireEvent.click(container.querySelector('[data-action="collapse-left-panel"]')!);
    expect(document.querySelector('[data-component-search]')).not.toBeInTheDocument();
    expect(container.querySelector('[data-action="expand-left-panel"]')).toBeInTheDocument();

    fireEvent.click(container.querySelector('[data-action="expand-left-panel"]')!);
    expect(document.querySelector('[data-component-search]')).toBeInTheDocument();
  });
});
