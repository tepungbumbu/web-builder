/**
 * @file Responsive style resolution and mobile-first CSS generation.
 *
 * Model: a node's base `styles` is the **desktop** layer. `responsive.tablet`
 * and `responsive.mobile` hold overrides. The editor resolves the *effective*
 * style map for whichever breakpoint is being edited/previewed; CSS export
 * emits a mobile-first cascade (base + `min-width` media queries).
 */

import type { Breakpoint, StyleMap } from '../index.js';
import { BREAKPOINT_MIN_WIDTH } from '../constants/index.js';
import type { ComponentNode } from '../types/index.js';

/**
 * Resolve the effective styles for a node at a given breakpoint.
 *
 * Cascade (larger breakpoints are the fallback for smaller ones):
 * - `desktop` → base `styles`
 * - `tablet`  → base `styles` overlaid with `responsive.tablet`
 * - `mobile`  → base `styles` overlaid with `responsive.tablet` then `responsive.mobile`
 *
 * So a value set only on desktop still applies on tablet/mobile ("falls back
 * to desktop when tablet not set"), while smaller breakpoints override larger.
 *
 * @param node - Node whose styles to resolve.
 * @param breakpoint - Breakpoint to resolve for.
 * @returns A flat, fully-resolved style map.
 */
export function resolveStyles(node: ComponentNode, breakpoint: Breakpoint): StyleMap {
  const base = node.styles;
  const tablet = node.responsive?.tablet;
  const mobile = node.responsive?.mobile;
  switch (breakpoint) {
    case 'desktop':
      return { ...base };
    case 'tablet':
      return { ...base, ...tablet };
    case 'mobile':
      return { ...base, ...tablet, ...mobile };
  }
}

/** Convert a camelCase CSS property to kebab-case (`flexDirection` → `flex-direction`). */
export function camelToKebab(prop: string): string {
  return prop.replace(/[A-Z]/g, (m) => `-${m.toLowerCase()}`);
}

/** Serialize a style map to a CSS declaration block body (no braces). */
function declarations(styles: StyleMap, indent = '  '): string {
  return Object.entries(styles)
    .map(([prop, value]) => `${indent}${camelToKebab(prop)}: ${String(value)};`)
    .join('\n');
}

/** Return entries of `target` whose value differs from `prev`. */
function diffStyles(target: StyleMap, prev: StyleMap): StyleMap {
  const out: StyleMap = {};
  for (const [prop, value] of Object.entries(target)) {
    if (prev[prop] !== value) out[prop] = value;
  }
  return out;
}

/**
 * Generate a mobile-first CSS rule set for a single node.
 *
 * Emits the mobile-resolved styles as the base rule, then `min-width` media
 * queries carrying only the properties that change at tablet and desktop.
 * Empty layers are omitted.
 *
 * @param node - Node to serialize.
 * @param selector - CSS selector for the base rule (e.g. `#id` or `.cls`).
 * @returns A CSS string.
 */
export function generateComponentCss(node: ComponentNode, selector: string): string {
  const mobile = resolveStyles(node, 'mobile');
  const tablet = resolveStyles(node, 'tablet');
  const desktop = resolveStyles(node, 'desktop');

  const blocks: string[] = [];
  if (Object.keys(mobile).length > 0) {
    blocks.push(`${selector} {\n${declarations(mobile)}\n}`);
  }

  const tabletDiff = diffStyles(tablet, mobile);
  if (Object.keys(tabletDiff).length > 0) {
    blocks.push(
      `@media (min-width: ${String(BREAKPOINT_MIN_WIDTH.tablet)}px) {\n` +
        `  ${selector} {\n${declarations(tabletDiff, '    ')}\n  }\n}`,
    );
  }

  const desktopDiff = diffStyles(desktop, tablet);
  if (Object.keys(desktopDiff).length > 0) {
    blocks.push(
      `@media (min-width: ${String(BREAKPOINT_MIN_WIDTH.desktop)}px) {\n` +
        `  ${selector} {\n${declarations(desktopDiff, '    ')}\n  }\n}`,
    );
  }

  return blocks.join('\n\n');
}
