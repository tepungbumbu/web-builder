/**
 * @file HTML generation: walks the normalized component tree and emits
 * semantic, escaped markup. Each element carries `data-cid="<id>"` so the
 * generated CSS can target it. Hidden nodes (Phase 3 `props.hidden`) are
 * omitted from output.
 */

import type { BuilderDocument, ComponentNode } from '@builder/core';
import {
  containerTagFor,
  evalCondition,
  getComponentSpec,
  isContainer,
  resolveTemplate,
  vnodeToHtml,
} from '@builder/core';
import type { RenderOptions } from './types.js';

/** Resolve `{{path}}` templates in a node's string props against a record. */
function resolveProps(node: ComponentNode, record: Record<string, unknown>): ComponentNode {
  if (Object.keys(record).length === 0) return node;
  const props: Record<string, unknown> = {};
  for (const [key, value] of Object.entries(node.props)) {
    props[key] = typeof value === 'string' ? resolveTemplate(value, record) : value;
  }
  return { ...node, props };
}

/** Build the hidden honeypot + form attributes for a `Form` container. */
function formAttrs(node: ComponentNode): { attrs: string; honeypot: string } {
  const action = str(node.props.action);
  const honeypotField = str(node.props.honeypotField) || 'company';
  const attrs =
    (action ? ` action="${escapeAttr(action)}"` : '') + ' method="post" data-handler="' + escapeAttr(str(node.props.method) || 'webhook') + '"';
  const honeypot = `<input type="text" name="${escapeAttr(honeypotField)}" tabindex="-1" autocomplete="off" aria-hidden="true" style="position:absolute;left:-9999px" />`;
  return { attrs, honeypot };
}

/** Escape text for safe insertion into element content. */
export function escapeHtml(value: string): string {
  return value
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;');
}

/** Escape a value for use inside a double-quoted attribute. */
export function escapeAttr(value: string): string {
  return escapeHtml(value).replace(/"/g, '&quot;');
}

/** Coerce an unknown prop to a trimmed string. */
function str(value: unknown): string {
  if (typeof value === 'string') return value;
  if (typeof value === 'number' || typeof value === 'boolean') return String(value);
  return '';
}

/**
 * Rewrite a root-relative asset URL (`/uploads/...`) onto a CDN base, if given.
 * Absolute URLs and non-asset paths pass through unchanged.
 */
export function rewriteAssetUrl(url: string, assetBaseUrl?: string): string {
  if (!assetBaseUrl) return url;
  if (url.startsWith('/uploads/')) return `${assetBaseUrl.replace(/\/$/, '')}${url}`;
  return url;
}

/** Clamp a heading level prop to 1–6. */
function headingLevel(value: unknown): number {
  const n = typeof value === 'number' ? value : Number(value);
  if (!Number.isFinite(n)) return 1;
  return Math.min(6, Math.max(1, Math.round(n)));
}

/** Render one node (and its subtree) to an HTML string. */
export function renderNode(doc: BuilderDocument, id: string, opts: RenderOptions): string {
  const original: ComponentNode | undefined = doc.nodes[id];
  if (!original) return '';
  if (original.props.hidden === true) return ''; // hidden components aren't published

  const record = opts.data?.record ?? {};

  // Conditional rendering: skip when `showIf` resolves falsy (spec 7.2).
  if (typeof original.props.showIf === 'string' && !evalCondition(original.props.showIf, record)) {
    return '';
  }

  // Dynamic list: repeat the node once per entry of a bound collection.
  if (typeof original.props.repeat === 'string' && opts.data?.collections) {
    const entries = opts.data.collections[original.props.repeat] ?? [];
    const restProps = { ...original.props };
    delete restProps.repeat;
    const template = { ...original, props: restProps };
    return entries
      .map((entry) =>
        renderResolved(doc, template, { ...opts, data: { ...opts.data, record: entry } }),
      )
      .join('');
  }

  return renderResolved(doc, original, opts);
}

/** Render a single node (templates already available via `opts.data.record`). */
function renderResolved(doc: BuilderDocument, original: ComponentNode, opts: RenderOptions): string {
  const node = resolveProps(original, opts.data?.record ?? {});
  const cid = `data-cid="${escapeAttr(node.id)}"`;

  // Container types wrap their children in the configured tag.
  if (isContainer(node.type)) {
    const tag = containerTagFor(node);
    const children = node.childIds.map((child) => renderNode(doc, child, opts)).join('');
    if (node.type === 'Form') {
      const { attrs, honeypot } = formAttrs(node);
      return `<${tag} ${cid}${attrs}>${honeypot}${children}</${tag}>`;
    }
    return `<${tag} ${cid}>${children}</${tag}>`;
  }

  switch (node.type) {
    case 'Heading': {
      const level = headingLevel(node.props.level);
      return `<h${String(level)} ${cid}>${escapeHtml(str(node.props.text))}</h${String(level)}>`;
    }
    case 'Text':
      return `<p ${cid}>${escapeHtml(str(node.props.text))}</p>`;
    case 'Button': {
      const href = escapeAttr(str(node.props.href) || '#');
      return `<a ${cid} href="${href}">${escapeHtml(str(node.props.text))}</a>`;
    }
    case 'Image': {
      const src = escapeAttr(rewriteAssetUrl(str(node.props.src), opts.assetBaseUrl));
      const alt = escapeAttr(str(node.props.alt));
      return `<img ${cid} src="${src}" alt="${alt}" loading="lazy" decoding="async" />`;
    }
    default: {
      // Every other component renders from its shared registry description.
      const spec = getComponentSpec(node.type);
      if (!spec.describe) return '';
      return vnodeToHtml(spec.describe(node), { 'data-cid': node.id });
    }
  }
}

/** Render the full document body (all root nodes, in order). */
export function generateBodyHtml(doc: BuilderDocument, opts: RenderOptions = {}): string {
  return doc.rootIds.map((id) => renderNode(doc, id, opts)).join('');
}
