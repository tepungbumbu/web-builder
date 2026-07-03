/**
 * @file QG6 test: every component in the registry produces valid output without
 * throwing (spec 6.1) — leaves serialize to HTML, containers expose a tag.
 */

import { describe, it, expect } from 'vitest';
import {
  COMPONENT_TYPES,
  COMPONENT_REGISTRY,
  getComponentSpec,
  isContainer,
  containerTagFor,
  vnodeToHtml,
  type ComponentNode,
  type ComponentType,
} from '../index.js';

/** Build a node from a type's registry defaults. */
function nodeOf(type: ComponentType): ComponentNode {
  const spec = COMPONENT_REGISTRY[type];
  return {
    id: `id-${type}`,
    type,
    props: structuredClone(spec.defaultProps),
    styles: structuredClone(spec.defaultStyles),
    parentId: null,
    childIds: [],
    order: 0,
  };
}

describe('Component library', () => {
  it('registers 30+ components across all categories', () => {
    expect(COMPONENT_TYPES.length).toBeGreaterThanOrEqual(30);
    const categories = new Set(COMPONENT_TYPES.map((t) => getComponentSpec(t).category));
    expect(categories).toEqual(
      new Set(['Layout', 'Typography', 'Media', 'Forms', 'Navigation', 'Data', 'Feedback']),
    );
  });

  it('renders every component without errors', () => {
    for (const type of COMPONENT_TYPES) {
      const node = nodeOf(type);
      if (isContainer(type)) {
        expect(typeof containerTagFor(node)).toBe('string');
        // Container types have no describe (they render children).
        expect(getComponentSpec(type).describe).toBeUndefined();
      } else {
        const spec = getComponentSpec(type);
        // Bespoke leaves (Heading/Text/Button/Image) may lack a describe.
        if (spec.describe) {
          const html = vnodeToHtml(spec.describe(node), { 'data-cid': node.id });
          expect(html.length).toBeGreaterThan(0);
          expect(html).toContain('data-cid="id-');
        }
      }
    }
  });

  it('escapes user content in described components', () => {
    const badge = nodeOf('Badge');
    badge.props.text = '<script>alert(1)</script>';
    const html = vnodeToHtml(getComponentSpec('Badge').describe!(badge));
    expect(html).toContain('&lt;script&gt;');
    expect(html).not.toContain('<script>');
  });
});
