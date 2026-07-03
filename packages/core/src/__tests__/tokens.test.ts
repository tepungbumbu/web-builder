/**
 * @file QG6 tests for the design-token engine + theme system (spec 6.2/6.3).
 */

import { describe, it, expect } from 'vitest';
import {
  LIGHT_TOKENS,
  DARK_TOKENS,
  THEME_PRESETS,
  resolveTheme,
  flattenTokens,
  tokenVarName,
  tokensToCssVars,
  resolveRefsToVars,
  resolveRefsToValues,
  resolveStyleTokens,
} from '../index.js';

describe('Design tokens', () => {
  it('flattens nested tokens into dotted paths', () => {
    const flat = flattenTokens(LIGHT_TOKENS);
    expect(flat['colors.primary']).toBe('#2563eb');
    expect(flat['typography.fontFamily.body']).toBeDefined();
    expect(flat['spacing.md']).toBe('16px');
  });

  it('maps token paths to CSS variable names', () => {
    expect(tokenVarName('colors.primary')).toBe('--colors-primary');
    expect(tokenVarName('typography.fontSize.lg')).toBe('--typography-fontSize-lg');
  });

  it('emits a :root block of CSS variables', () => {
    const css = tokensToCssVars(LIGHT_TOKENS);
    expect(css).toContain(':root {');
    expect(css).toContain('--colors-primary: #2563eb;');
  });

  it('resolves $refs to var() (preserving the path for live theming)', () => {
    expect(resolveRefsToVars('1px solid $colors.border')).toBe('1px solid var(--colors-border)');
    expect(resolveRefsToVars('$colors.primary')).toBe('var(--colors-primary)');
  });

  it('resolves $refs to literal values against a token set', () => {
    expect(resolveRefsToValues('$colors.primary', LIGHT_TOKENS)).toBe('#2563eb');
    expect(resolveRefsToValues('$colors.primary', DARK_TOKENS)).toBe('#60a5fa');
    // Unknown refs are left intact.
    expect(resolveRefsToValues('$colors.nope', LIGHT_TOKENS)).toBe('$colors.nope');
  });

  it('applies a resolver across a style map, leaving numbers untouched', () => {
    const out = resolveStyleTokens({ color: '$colors.text', fontWeight: 700 }, resolveRefsToVars);
    expect(out.color).toBe('var(--colors-text)');
    expect(out.fontWeight).toBe(700);
  });
});

describe('Theme system', () => {
  it('exposes the four presets', () => {
    expect(Object.keys(THEME_PRESETS)).toEqual(['Modern', 'Minimal', 'Bold', 'Elegant']);
  });

  it('resolves preset + mode to distinct token sets (theme switching)', () => {
    const light = resolveTheme('Modern', 'light');
    const dark = resolveTheme('Modern', 'dark');
    expect(light.colors.background).not.toBe(dark.colors.background);
    // Bold preset overrides the primary colour.
    expect(resolveTheme('Bold', 'light').colors.primary).toBe('#e11d48');
    // Unknown preset falls back to Modern.
    expect(resolveTheme('Nope', 'light').colors.primary).toBe(LIGHT_TOKENS.colors.primary);
  });
});
