/**
 * @file QG2 "Responsive Values" + CSS generation tests for the `@builder/core`
 * responsive engine.
 */

import { describe, it, expect } from 'vitest';
import type { ComponentNode } from '@builder/core';
import { resolveStyles, generateComponentCss, camelToKebab } from '@builder/core';

/** Build a node with the given base styles and responsive overrides. */
function makeNode(
  styles: ComponentNode['styles'],
  responsive?: ComponentNode['responsive'],
): ComponentNode {
  return {
    id: '00000000-0000-4000-8000-000000000000',
    type: 'Container',
    props: {},
    styles,
    responsive,
    parentId: null,
    childIds: [],
    order: 0,
  };
}

describe('Responsive Values', () => {
  it('resolves mobile-first values (smaller breakpoints override larger)', () => {
    const node = makeNode(
      { fontSize: '32px', color: '#000' },
      { tablet: { fontSize: '24px' }, mobile: { fontSize: '18px' } },
    );
    expect(resolveStyles(node, 'desktop').fontSize).toBe('32px');
    expect(resolveStyles(node, 'tablet').fontSize).toBe('24px');
    expect(resolveStyles(node, 'mobile').fontSize).toBe('18px');
    // Non-overridden props cascade down from the base (desktop) layer.
    expect(resolveStyles(node, 'mobile').color).toBe('#000');
  });

  it('falls back to desktop when tablet not set', () => {
    const node = makeNode({ padding: '40px' }, { mobile: { padding: '8px' } });
    // tablet has no override → resolves to the desktop base value.
    expect(resolveStyles(node, 'tablet').padding).toBe('40px');
    // mobile still applies its own override.
    expect(resolveStyles(node, 'mobile').padding).toBe('8px');
  });

  it('mobile inherits tablet override when its own is absent', () => {
    const node = makeNode({ gap: '10px' }, { tablet: { gap: '6px' } });
    expect(resolveStyles(node, 'mobile').gap).toBe('6px');
  });

  it('generates a full mobile-first cascade with three distinct values', () => {
    // desktop base = 3 cols, tablet = 2 cols, mobile = 1 col.
    const node = makeNode(
      { gridTemplateColumns: '1fr 1fr 1fr' },
      { tablet: { gridTemplateColumns: '1fr 1fr' }, mobile: { gridTemplateColumns: '1fr' } },
    );
    const css = generateComponentCss(node, '#el');

    // Base rule = mobile-resolved (smallest) value.
    expect(css).toMatch(/#el \{[^}]*grid-template-columns: 1fr;/s);
    // Tablet override at min-width: 768px.
    expect(css).toContain('@media (min-width: 768px)');
    expect(css).toMatch(/min-width: 768px[^}]*grid-template-columns: 1fr 1fr;/s);
    // Desktop override at min-width: 1440px.
    expect(css).toContain('@media (min-width: 1440px)');
    expect(css).toMatch(/min-width: 1440px[^}]*grid-template-columns: 1fr 1fr 1fr;/s);
  });

  it('a tablet-only override surfaces at the 768px query (and cascades to mobile)', () => {
    // With no mobile override, tablet cascades down to mobile, so the base rule
    // holds the tablet value and the desktop base is restored at 1440px.
    const node = makeNode({ display: 'block' }, { tablet: { display: 'flex' } });
    const css = generateComponentCss(node, '.c');
    expect(css).toMatch(/\.c \{[^}]*display: flex;/s); // base (mobile) = tablet value
    expect(css).toContain('@media (min-width: 1440px)');
    expect(css).toMatch(/min-width: 1440px[^}]*display: block;/s);
  });

  it('camelToKebab converts CSS property names', () => {
    expect(camelToKebab('flexDirection')).toBe('flex-direction');
    expect(camelToKebab('backgroundColor')).toBe('background-color');
    expect(camelToKebab('gap')).toBe('gap');
  });
});
