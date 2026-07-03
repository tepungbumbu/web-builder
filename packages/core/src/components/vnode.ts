/**
 * @file A tiny virtual-node representation shared by the editor (→ React) and
 * the static renderer (→ HTML string). Component structure is described once as
 * a `VNode` tree so new components don't have to be authored twice.
 */

/** A framework-agnostic element description. */
export interface VNode {
  /** HTML tag name. */
  tag: string;
  /** Attributes (strings/numbers/booleans; `undefined` values are dropped). */
  attrs?: Record<string, string | number | boolean | undefined>;
  /** Space-separated class names. */
  className?: string;
  /** Child nodes (mutually exclusive with `text`). */
  children?: VNode[];
  /** Text content for a leaf element (mutually exclusive with `children`). */
  text?: string;
}

/**
 * Element constructor helper.
 *
 * @param tag - Tag name.
 * @param opts - Attributes, class, and text/children.
 */
export function el(
  tag: string,
  opts: Omit<VNode, 'tag'> = {},
): VNode {
  return { tag, ...opts };
}

/** Escape text for element content. */
export function escapeHtml(value: string): string {
  return value.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
}

/** Escape a value for a double-quoted attribute. */
export function escapeAttr(value: string): string {
  return escapeHtml(value).replace(/"/g, '&quot;');
}

/** Void (self-closing) HTML elements. */
const VOID_TAGS = new Set(['hr', 'img', 'input', 'br', 'source', 'meta', 'link']);

/** Serialize an attribute map to an HTML attribute string. */
function serializeAttrs(attrs: VNode['attrs']): string {
  if (!attrs) return '';
  const parts: string[] = [];
  for (const [key, value] of Object.entries(attrs)) {
    if (value === undefined || value === false) continue;
    if (value === true) parts.push(` ${key}`);
    else parts.push(` ${key}="${escapeAttr(String(value))}"`);
  }
  return parts.join('');
}

/**
 * Serialize a {@link VNode} tree to an HTML string.
 *
 * @param vnode - The node to serialize.
 * @param rootAttrs - Extra attributes merged onto the root element (e.g.
 *   `data-cid`), used by the static renderer.
 * @returns HTML markup.
 */
export function vnodeToHtml(vnode: VNode, rootAttrs: Record<string, string> = {}): string {
  const classAttr = vnode.className ? { class: vnode.className } : {};
  const attrs = serializeAttrs({ ...classAttr, ...vnode.attrs, ...rootAttrs });
  if (VOID_TAGS.has(vnode.tag)) return `<${vnode.tag}${attrs} />`;
  const inner =
    vnode.text !== undefined
      ? escapeHtml(vnode.text)
      : (vnode.children ?? []).map((child) => vnodeToHtml(child)).join('');
  return `<${vnode.tag}${attrs}>${inner}</${vnode.tag}>`;
}

/** Serialize just a node's inner content (children/text) to HTML. */
export function vnodeInnerHtml(vnode: VNode): string {
  if (vnode.text !== undefined) return escapeHtml(vnode.text);
  return (vnode.children ?? []).map((child) => vnodeToHtml(child)).join('');
}
