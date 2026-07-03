/**
 * @file Tests for the PropertyPanel: empty state, populated state, and
 * live content/style updates flowing into the store.
 */

import { describe, it, expect } from 'vitest';
import { render, screen, fireEvent } from '@testing-library/react';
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

  it('deletes the selected component', () => {
    const id = store().addComponent('Button', null);
    store().selectComponent(id);
    const { container } = render(<PropertyPanel />);
    const del = container.querySelector('[data-action="delete"]')!;
    fireEvent.click(del);
    expect(store().document.nodes[id]).toBeUndefined();
  });
});
