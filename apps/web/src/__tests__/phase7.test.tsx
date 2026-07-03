/**
 * @file QG7 editor integration tests: the plugin system (components appear in
 * the sidebar, hooks fire, render) and multi-page management.
 */

import { describe, it, expect, vi, afterEach } from 'vitest';
import { render, fireEvent } from '@testing-library/react';
import { DndContext } from '@dnd-kit/core';
import { el, type ComponentType, type Plugin } from '@builder/core';
import { useEditorStore } from '../stores/editorStore.js';
import { pluginRegistry } from '../plugins/registry.js';
import { Sidebar } from '../components/Sidebar.js';
import { EditorWrapper } from '../components/EditorWrapper.js';
import { PageManager } from '../components/PageManager.js';

const store = () => useEditorStore.getState();

/** A plugin contributing a "Stars" component. */
function starsPlugin(onAdd = vi.fn()): Plugin {
  return {
    name: 'stars-test',
    version: '1.0.0',
    registerComponents: () => [
      {
        type: 'stars-test/Stars',
        category: 'Data',
        label: 'Star Rating',
        icon: '★',
        description: 'A star rating widget.',
        defaultProps: { value: 3 },
        defaultStyles: { color: '#f59e0b' },
        contentFields: [{ key: 'value', label: 'Stars', kind: 'number' }],
        describe: (n) => el('span', { className: 'stars', text: '★'.repeat(Number(n.props.value) || 0) }),
      },
    ],
    onComponentAdd: onAdd,
  };
}

afterEach(() => {
  // Keep the shared singleton clean between tests.
  pluginRegistry.unregister('stars-test');
});

describe('Plugin system (editor)', () => {
  it('shows plugin components in the sidebar and fires hooks on add', () => {
    const onAdd = vi.fn();
    pluginRegistry.register(starsPlugin(onAdd));

    const { container } = render(
      <DndContext>
        <Sidebar />
      </DndContext>,
    );
    // The plugin component appears as a draggable block.
    expect(container.querySelector('[data-block="stars-test/Stars"]')).toBeInTheDocument();

    // Adding it creates a node and fires the onComponentAdd hook.
    const id = store().addComponent('stars-test/Stars' as ComponentType, null);
    expect(onAdd).toHaveBeenCalledOnce();
    expect(store().document.nodes[id]?.type).toBe('stars-test/Stars');
  });

  it('renders a plugin component through the shared VNode pipeline (escaped)', () => {
    pluginRegistry.register(starsPlugin());
    const id = store().addComponent('stars-test/Stars' as ComponentType, null);
    store().updateComponent(id, { props: { value: 4 } });
    const { container } = render(
      <DndContext>
        <EditorWrapper id={id} />
      </DndContext>,
    );
    expect(container.querySelector('.stars')?.textContent).toBe('★★★★');
  });
});

describe('Multi-page management', () => {
  it('creates 3 pages, switches between them, and preserves each document', () => {
    // Start on Home; add content.
    store().addComponent('Heading', null);
    expect(store().pages).toHaveLength(1);

    const p2 = store().addPage('About');
    const p3 = store().addPage('Contact');
    expect(store().pages).toHaveLength(3);
    expect(store().currentPageId).toBe(p3);
    // New pages start empty.
    expect(store().document.rootIds).toHaveLength(0);

    // Add distinct content on the Contact page.
    store().addComponent('Text', null);
    expect(store().document.rootIds).toHaveLength(1);

    // Switch back to Home — its heading is preserved.
    store().switchPage('home');
    expect(store().document.rootIds).toHaveLength(1);
    expect(Object.values(store().document.nodes)[0]?.type).toBe('Heading');

    // Switch to About — still empty.
    store().switchPage(p2);
    expect(store().document.rootIds).toHaveLength(0);
  });

  it('renders a page selector and adds pages via the UI', () => {
    const { container } = render(<PageManager />);
    expect(container.querySelectorAll('[data-page-select] option')).toHaveLength(store().pages.length);
    fireEvent.click(container.querySelector('[data-action="add-page"]')!);
    expect(store().pages.length).toBeGreaterThanOrEqual(2);
  });

  it('has unique slugs per page', () => {
    store().addPage('About');
    store().addPage('About');
    const slugs = store().pages.map((p) => p.slug);
    expect(new Set(slugs).size).toBe(slugs.length);
  });
});
