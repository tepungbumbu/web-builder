/**
 * @file Maps a {@link ComponentNode} to a React element. Container types render
 * their children (with drop slots); the four Phase 1 leaves keep bespoke,
 * interactive rendering; every other component is rendered from its shared
 * `describe()` VNode via `dangerouslySetInnerHTML` (static structure). Styles
 * are resolved for the active breakpoint, then token refs (`$colors.x` →
 * `var(--colors-x)`) and animation properties are applied.
 */

import { createElement, type CSSProperties, type JSX, type ReactNode } from 'react';
import type { AnimationConfig, ComponentNode } from '@builder/core';
import {
  resolveStyles,
  resolveStyleTokens,
  resolveRefsToVars,
  animationStyle,
  isContainer,
  containerTagFor,
  vnodeInnerHtml,
} from '@builder/core';
import { useEditorStore } from '../stores/editorStore.js';
import { asClampedInt, asText } from '../utils/strings.js';
import { specFor } from '../plugins/registry.js';
import { interleaveSlots } from './DropSlot.js';

/** Resolve a node's effective inline style: breakpoint + tokens + animation. */
function computeStyle(node: ComponentNode, breakpoint: Parameters<typeof resolveStyles>[1]): CSSProperties {
  const resolved = resolveStyles(node, breakpoint);
  const tokenized = resolveStyleTokens(resolved, resolveRefsToVars);
  const anim =
    node.props.animation && typeof node.props.animation === 'object'
      ? animationStyle(node.props.animation as AnimationConfig, node.order)
      : {};
  return { ...tokenized, ...anim };
}

/** Render a node from its registry `describe()` VNode (static leaf). */
function LeafBlock({ node, style }: { node: ComponentNode; style: CSSProperties }) {
  const spec = specFor(node.type);
  if (!spec?.describe) return null;
  const vnode = spec.describe(node);
  const inner = vnodeInnerHtml(vnode);

  const props: Record<string, unknown> = { style, className: vnode.className };
  for (const [key, value] of Object.entries(vnode.attrs ?? {})) {
    if (value !== undefined) props[key] = value;
  }
  if (inner !== '') props.dangerouslySetInnerHTML = { __html: inner };
  return createElement(vnode.tag, props);
}

/** Render a Heading as the h1–h6 tag indicated by `props.level`. */
function HeadingBlock({ node, style }: { node: ComponentNode; style: CSSProperties }) {
  const level = asClampedInt(node.props.level, 1, 1, 6);
  const Tag = `h${String(level)}` as keyof JSX.IntrinsicElements;
  return <Tag style={style}>{asText(node.props.text)}</Tag>;
}

/**
 * Render a node by dispatching on its type.
 *
 * @param props.id - Node id to render.
 * @param props.renderChild - Renders a child by id (injected to avoid a
 *   circular import with {@link EditorWrapper}).
 */
export function ComponentRenderer({
  id,
  renderChild,
}: {
  id: string;
  renderChild: (childId: string) => ReactNode;
}) {
  const node = useEditorStore((s) => s.document.nodes[id]);
  const breakpoint = useEditorStore((s) => s.device);
  if (!node) return null;

  const style = computeStyle(node, breakpoint);

  // Container types: render the configured tag wrapping children + drop slots.
  if (isContainer(node.type)) {
    const Tag = containerTagFor(node) as keyof JSX.IntrinsicElements;
    return (
      <Tag style={style} data-empty={node.childIds.length === 0}>
        {node.childIds.length === 0 ? (
          <span style={{ color: '#94a3b8', fontSize: 13 }}>Drop components here</span>
        ) : (
          interleaveSlots(node.id, node.childIds, renderChild)
        )}
      </Tag>
    );
  }

  switch (node.type) {
    case 'Heading':
      return <HeadingBlock node={node} style={style} />;
    case 'Text':
      return <p style={style}>{asText(node.props.text)}</p>;
    case 'Button':
      return (
        <a
          href={asText(node.props.href) || '#'}
          style={style}
          onClick={(e) => {
            e.preventDefault();
          }}
        >
          {asText(node.props.text)}
        </a>
      );
    case 'Image':
      return <img src={asText(node.props.src)} alt={asText(node.props.alt)} style={style} />;
    default:
      return <LeafBlock node={node} style={style} />;
  }
}
