/**
 * @file Tests for preview mode (spec 5.1): toggling swaps the editor chrome for
 * a read-only preview iframe whose srcDoc is the rendered document.
 */

import { describe, it, expect } from 'vitest';
import { render } from '@testing-library/react';
import { DndContext } from '@dnd-kit/core';
import { useEditorStore } from '../stores/editorStore.js';
import { PreviewCanvas } from '../components/PreviewCanvas.js';

const store = () => useEditorStore.getState();

describe('Preview mode', () => {
  it('setMode toggles the store and clears selection', () => {
    const id = store().addComponent('Heading', null);
    store().selectComponent(id);
    store().setMode('preview');
    expect(store().mode).toBe('preview');
    expect(store().selectedId).toBeNull();
    store().setMode('edit');
    expect(store().mode).toBe('edit');
  });

  it('renders the document into a device-width preview iframe', () => {
    const id = store().addComponent('Heading', null);
    store().updateComponent(id, { props: { text: 'Preview me', level: 1 } });
    const { container } = render(
      <DndContext>
        <PreviewCanvas />
      </DndContext>,
    );
    const iframe = container.querySelector<HTMLIFrameElement>('[data-preview-frame]')!;
    expect(iframe).toBeInTheDocument();
    expect(iframe.getAttribute('srcdoc')).toContain('Preview me');
    expect(iframe.getAttribute('srcdoc')).toContain('<!doctype html>');
  });

  it('exposes preview device switches', () => {
    render(
      <DndContext>
        <PreviewCanvas />
      </DndContext>,
    );
    expect(document.querySelector('[data-preview-device="mobile"]')).toBeInTheDocument();
  });
});
