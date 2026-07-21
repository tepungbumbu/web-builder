/**
 * @file CSS generation. Reuses the Phase 2 responsive engine
 * (`generateComponentCss`) to emit a mobile-first cascade per node, resolves
 * design-token refs (`$colors.x` → `var(--colors-x)`), and ships a reset plus
 * the component base styles for consistent, Lighthouse-friendly output.
 */

import type { BuilderDocument, ComponentNode } from '@builder/core';
import {
  BASE_COMPONENT_CSS,
  generateComponentCss,
  resolveRefsToVars,
  resolveStyleTokens,
} from '@builder/core';

/** Minimal reset applied before component styles. */
export const RESET_CSS = `*,*::before,*::after{box-sizing:border-box}
body{margin:0;font-family:system-ui,-apple-system,sans-serif;line-height:1.5}
img{max-width:100%;height:auto}
a{color:inherit}`;

/** Resolve `$token` refs to CSS vars in a node's base + responsive styles. */
export function resolveNodeTokens(node: ComponentNode): ComponentNode {
  const resolved: ComponentNode = {
    ...node,
    styles: resolveStyleTokens(node.styles, resolveRefsToVars),
  };
  if (node.responsive) {
    resolved.responsive = {
      tablet: node.responsive.tablet ? resolveStyleTokens(node.responsive.tablet, resolveRefsToVars) : undefined,
      mobile: node.responsive.mobile ? resolveStyleTokens(node.responsive.mobile, resolveRefsToVars) : undefined,
    };
  }
  return resolved;
}

/**
 * Generate just the per-node mobile-first responsive rules (targeted by
 * `[data-cid]`) — the piece that varies per document. Split out from
 * {@link generateCss} so callers that ship the reset/base CSS separately
 * (e.g. the multi-file static export) don't have to duplicate this loop.
 */
export function generateResponsiveCss(doc: BuilderDocument): string {
  const blocks: string[] = [];
  for (const node of Object.values(doc.nodes)) {
    if (node.props.hidden === true) continue;
    const rule = generateComponentCss(resolveNodeTokens(node), `[data-cid="${node.id}"]`);
    if (rule) blocks.push(rule);
  }
  return blocks.join('\n\n');
}

/**
 * Generate the full stylesheet for a document: reset + component base styles +
 * each node's token-resolved responsive rules (targeted by `[data-cid]`).
 */
export function generateCss(doc: BuilderDocument): string {
  return [RESET_CSS, BASE_COMPONENT_CSS, generateResponsiveCss(doc)].filter(Boolean).join('\n\n');
}
