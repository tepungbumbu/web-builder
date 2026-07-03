/**
 * @file Render tests for the five core components via the store + renderer.
 */

import { describe, it, expect } from 'vitest';
import { render, screen } from '@testing-library/react';
import type { ReactNode } from 'react';
import { useEditorStore } from '../stores/editorStore.js';
import { ComponentRenderer } from '../components/ComponentRenderer.js';

const store = () => useEditorStore.getState();

/** Render a node id through ComponentRenderer, recursing on children. */
function renderNode(id: string): ReactNode {
  return <ComponentRenderer key={id} id={id} renderChild={renderNode} />;
}

describe('Components', () => {
  it('renders Container with children', () => {
    const container = store().addComponent('Container', null);
    store().addComponent('Text', container);
    render(<>{renderNode(container)}</>);
    expect(screen.getByText('Some descriptive text goes here.')).toBeInTheDocument();
  });

  it('renders Heading with correct tag level', () => {
    const id = store().addComponent('Heading', null);
    store().updateComponent(id, { props: { text: 'Title', level: 3 } });
    render(<>{renderNode(id)}</>);
    const heading = screen.getByText('Title');
    expect(heading.tagName).toBe('H3');
  });

  it('renders Text with content', () => {
    const id = store().addComponent('Text', null);
    store().updateComponent(id, { props: { text: 'Hello world' } });
    render(<>{renderNode(id)}</>);
    expect(screen.getByText('Hello world')).toBeInTheDocument();
  });

  it('renders Button with href', () => {
    const id = store().addComponent('Button', null);
    store().updateComponent(id, { props: { text: 'Go', href: 'https://example.com' } });
    render(<>{renderNode(id)}</>);
    const link = screen.getByText('Go').closest('a');
    expect(link).toHaveAttribute('href', 'https://example.com');
  });

  it('renders Image with src and alt', () => {
    const id = store().addComponent('Image', null);
    store().updateComponent(id, { props: { src: 'https://img/x.png', alt: 'A cat' } });
    render(<>{renderNode(id)}</>);
    const img = screen.getByAltText('A cat');
    expect(img).toHaveAttribute('src', 'https://img/x.png');
  });
});
