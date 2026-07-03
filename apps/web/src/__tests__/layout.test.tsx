/**
 * @file QG2 "Layout Engine" functional tests: flexbox, grid, spacing,
 * nesting, breakpoint switching, and responsive CSS generation driven through
 * the store and PropertyPanel.
 */

import { describe, it, expect } from 'vitest';
import { render, fireEvent } from '@testing-library/react';
import { generateComponentCss, resolveStyles } from '@builder/core';
import { useEditorStore } from '../stores/editorStore.js';
import { PropertyPanel } from '../components/PropertyPanel.js';
import { ComponentTree } from '../components/ComponentTree.js';

const store = () => useEditorStore.getState();
const node = (id: string) => {
  const n = store().document.nodes[id];
  if (!n) throw new Error('missing node');
  return n;
};

/** Select a node and render the property panel for it. */
function panelFor(id: string) {
  store().selectComponent(id);
  return render(<PropertyPanel />);
}

describe('Layout Engine', () => {
  it('applies flexbox styles correctly', () => {
    const id = store().addComponent('Container', null);
    const { container } = panelFor(id);

    // Switch display to flex, then set direction + justify + align.
    fireEvent.click(container.querySelector('[data-control="display"] [data-value="flex"]')!);
    fireEvent.click(container.querySelector('[data-control="flexDirection"] [data-value="row"]')!);
    fireEvent.change(container.querySelector('[data-control="justifyContent"]')!, {
      target: { value: 'space-between' },
    });
    fireEvent.change(container.querySelector('[data-control="alignItems"]')!, {
      target: { value: 'center' },
    });

    const s = node(id).styles;
    expect(s.display).toBe('flex');
    expect(s.flexDirection).toBe('row');
    expect(s.justifyContent).toBe('space-between');
    expect(s.alignItems).toBe('center');
  });

  it('applies grid styles correctly', () => {
    const id = store().addComponent('Container', null);
    const { container } = panelFor(id);

    fireEvent.click(container.querySelector('[data-control="display"] [data-value="grid"]')!);
    const addColumn = container.querySelector('[data-control="gridTemplateColumns"] [data-track-add]')!;
    fireEvent.click(addColumn);
    fireEvent.click(addColumn);
    fireEvent.click(addColumn);

    expect(node(id).styles.display).toBe('grid');
    expect(node(id).styles.gridTemplateColumns).toBe('1fr 1fr 1fr');
  });

  it('applies spacing with the visual editor', () => {
    const id = store().addComponent('Container', null);
    const { container } = panelFor(id);

    fireEvent.change(container.querySelector('[data-side="padding-top"]')!, {
      target: { value: '16px' },
    });
    expect(node(id).styles.paddingTop).toBe('16px');

    // "Apply top to all sides" copies the top value across.
    fireEvent.click(container.querySelector('[data-spacing-all="padding"]')!);
    const s = node(id).styles;
    expect(s.paddingRight).toBe('16px');
    expect(s.paddingBottom).toBe('16px');
    expect(s.paddingLeft).toBe('16px');
  });

  it('handles nested containers with visual indentation', () => {
    const outer = store().addComponent('Container', null);
    const mid = store().addComponent('Container', outer);
    const inner = store().addComponent('Container', mid);
    expect(node(inner).parentId).toBe(mid);
    expect(node(mid).parentId).toBe(outer);

    const { container } = render(<ComponentTree />);
    expect(container.querySelector(`[data-tree-item="${outer}"]`)?.getAttribute('data-tree-depth')).toBe('0');
    expect(container.querySelector(`[data-tree-item="${mid}"]`)?.getAttribute('data-tree-depth')).toBe('1');
    expect(container.querySelector(`[data-tree-item="${inner}"]`)?.getAttribute('data-tree-depth')).toBe('2');
  });

  it('switches breakpoints and writes to the correct layer', () => {
    const id = store().addComponent('Text', null);
    expect(store().device).toBe('desktop');

    // Switch to tablet *before* rendering, then change font size via the panel.
    store().setDevice('tablet');
    const { container } = panelFor(id);
    fireEvent.change(container.querySelector('[data-control="fontSize"]')!, {
      target: { value: '20px' },
    });

    // Written to the tablet override, base (desktop) unchanged.
    expect(node(id).responsive?.tablet?.fontSize).toBe('20px');
    expect(node(id).styles.fontSize).not.toBe('20px');
    // Resolution reflects the override at tablet, base at desktop.
    expect(resolveStyles(node(id), 'tablet').fontSize).toBe('20px');
    expect(resolveStyles(node(id), 'desktop').fontSize).toBe(node(id).styles.fontSize);
  });

  it('generates responsive CSS for a node built through the store', () => {
    const id = store().addComponent('Container', null);
    store().updateStyle(id, { display: 'grid', gridTemplateColumns: '1fr 1fr 1fr' }, 'desktop');
    store().updateStyle(id, { gridTemplateColumns: '1fr 1fr' }, 'tablet');
    store().updateStyle(id, { gridTemplateColumns: '1fr' }, 'mobile');

    const css = generateComponentCss(node(id), `[data-component-id="${id}"]`);
    expect(css).toMatch(/grid-template-columns: 1fr;/); // base = mobile (1 col)
    expect(css).toMatch(/min-width: 768px[^}]*grid-template-columns: 1fr 1fr;/s);
    expect(css).toMatch(/min-width: 1440px[^}]*grid-template-columns: 1fr 1fr 1fr;/s);
  });
});
