/**
 * @file Tests for the PropertyPanel: empty state, populated state, and
 * live content/style updates flowing into the store.
 */

import { describe, it, expect } from 'vitest';
import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import { useEditorStore } from '../stores/editorStore.js';
import { PropertyPanel } from '../components/PropertyPanel.js';

const store = () => useEditorStore.getState();

describe('Property Panel', () => {
  it('shows empty state when no selection', () => {
    render(<PropertyPanel />);
    expect(screen.getByText(/select a component/i)).toBeInTheDocument();
  });

  it('shows component properties when selected', () => {
    const id = store().addComponent('Heading', null);
    store().selectComponent(id);
    render(<PropertyPanel />);
    expect(screen.getByText('Heading')).toBeInTheDocument();
    expect(screen.getByText('Content')).toBeInTheDocument();
    expect(screen.getByText('Appearance')).toBeInTheDocument();
  });

  it('updates component on content change', () => {
    const id = store().addComponent('Text', null);
    store().selectComponent(id);
    render(<PropertyPanel />);
    const input = screen.getByDisplayValue('Some descriptive text goes here.');
    fireEvent.change(input, { target: { value: 'Updated copy' } });
    expect(store().document.nodes[id]?.props.text).toBe('Updated copy');
  });

  it('updates component on style change', () => {
    const id = store().addComponent('Text', null);
    store().selectComponent(id);
    const { container } = render(<PropertyPanel />);
    const fontSize = container.querySelector('[data-control="fontSize"]')!;
    fireEvent.change(fontSize, { target: { value: '22px' } });
    expect(store().document.nodes[id]?.styles.fontSize).toBe('22px');
  });

  it('deletes the selected component after confirming', async () => {
    const id = store().addComponent('Button', null);
    store().selectComponent(id);
    const { container } = render(<PropertyPanel />);
    const del = container.querySelector('[data-action="delete"]')!;
    fireEvent.click(del);
    // Deleting now asks for confirmation before mutating the document.
    expect(store().document.nodes[id]).toBeDefined();
    const confirmOk = container.querySelector('[data-action="confirm-ok"]')!;
    fireEvent.click(confirmOk);
    // The confirm/delete path is async (the dialog resolves a promise), so
    // the store mutation lands a tick after the click.
    await waitFor(() => expect(store().document.nodes[id]).toBeUndefined());
  });

  it('cancels delete without mutating the document', () => {
    const id = store().addComponent('Button', null);
    store().selectComponent(id);
    const { container } = render(<PropertyPanel />);
    const del = container.querySelector('[data-action="delete"]')!;
    fireEvent.click(del);
    const cancel = container.querySelector('[data-action="confirm-cancel"]')!;
    fireEvent.click(cancel);
    expect(store().document.nodes[id]).toBeDefined();
  });

  it('collapses and expands from the empty state', () => {
    const { container } = render(<PropertyPanel />);
    fireEvent.click(container.querySelector('[data-action="collapse-right-panel"]')!);
    expect(screen.queryByText(/select a component/i)).not.toBeInTheDocument();
    expect(container.querySelector('[data-action="expand-right-panel"]')).toBeInTheDocument();

    fireEvent.click(container.querySelector('[data-action="expand-right-panel"]')!);
    expect(screen.getByText(/select a component/i)).toBeInTheDocument();
  });

  it('collapses and expands while a component is selected', () => {
    const id = store().addComponent('Heading', null);
    store().selectComponent(id);
    const { container } = render(<PropertyPanel />);
    fireEvent.click(container.querySelector('[data-action="collapse-right-panel"]')!);
    expect(container.querySelector('[data-property-panel]')).not.toBeInTheDocument();

    fireEvent.click(container.querySelector('[data-action="expand-right-panel"]')!);
    expect(screen.getByText('Heading')).toBeInTheDocument();
  });
});
