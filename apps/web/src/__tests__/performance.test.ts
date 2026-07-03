/**
 * @file QG2 performance thresholds: resolving styles for 50 components and
 * generating their CSS should be well under budget, and a breakpoint switch
 * (a single store update) must be effectively instant.
 */

import { describe, it, expect } from 'vitest';
import { generateComponentCss, resolveStyles, type ComponentNode } from '@builder/core';
import { useEditorStore } from '../stores/editorStore.js';

/** Build N container nodes with responsive overrides for benchmarking. */
function makeNodes(n: number): ComponentNode[] {
  return Array.from({ length: n }, (_, i) => ({
    id: `${'0'.repeat(7)}${String(i).padStart(1, '0')}-0000-4000-8000-000000000000`,
    type: 'Container' as const,
    props: {},
    styles: { display: 'grid', gridTemplateColumns: '1fr 1fr 1fr', gap: '16px', padding: '24px' },
    responsive: { mobile: { gridTemplateColumns: '1fr' }, tablet: { gridTemplateColumns: '1fr 1fr' } },
    parentId: null,
    childIds: [],
    order: i,
  }));
}

describe('Performance', () => {
  it('resolves + generates CSS for 50 components in < 50ms', () => {
    const nodes = makeNodes(50);
    const start = performance.now();
    for (const node of nodes) {
      resolveStyles(node, 'mobile');
      resolveStyles(node, 'tablet');
      resolveStyles(node, 'desktop');
      generateComponentCss(node, `#n-${node.id}`);
    }
    const elapsed = performance.now() - start;
    expect(elapsed).toBeLessThan(50);
  });

  it('switches breakpoint in < 200ms', () => {
    const start = performance.now();
    useEditorStore.getState().setDevice('mobile');
    const elapsed = performance.now() - start;
    expect(useEditorStore.getState().device).toBe('mobile');
    expect(elapsed).toBeLessThan(200);
  });
});
