/**
 * @file The component registry (spec 6.1): the single source of truth for every
 * component type — its category, sidebar metadata, default props/styles, editable
 * fields, and (for leaf components) a `describe` function that produces the
 * shared {@link VNode} structure rendered by both the editor and the static
 * renderer. Container types (see `CONTAINER_TYPES`) render their children and so
 * have no `describe`.
 */

import type { ComponentCategory, ComponentType } from '../constants/index.js';
import { CONTAINER_TYPES } from '../constants/index.js';
import type { ComponentNode, StyleMap } from '../types/index.js';
import { el, type VNode } from './vnode.js';

/** An editable content field shown in the property panel. */
export interface ContentField {
  key: string;
  label: string;
  kind: 'text' | 'url' | 'number' | 'select' | 'boolean';
  options?: readonly string[];
}

/** Metadata + behavior for one component type. */
export interface ComponentSpec {
  category: ComponentCategory;
  label: string;
  icon: string;
  description: string;
  /** Fixed tag for container components (Container itself uses `props.tag`). */
  containerTag?: string;
  defaultProps: Record<string, unknown>;
  defaultStyles: StyleMap;
  contentFields: ContentField[];
  /** Leaf structure; omitted for container types. */
  describe?: (node: ComponentNode) => VNode;
}

/** Read a prop as a string. */
function s(node: ComponentNode, key: string, fallback = ''): string {
  const v = node.props[key];
  return typeof v === 'string' ? v : typeof v === 'number' ? String(v) : fallback;
}

/** Split a newline/comma list prop into items. */
function items(node: ComponentNode, key: string): string[] {
  const raw = s(node, key);
  return raw
    .split(/[\n,]/)
    .map((x) => x.trim())
    .filter((x) => x.length > 0);
}

const textField: ContentField = { key: 'text', label: 'Text', kind: 'text' };

/** The registry, keyed by component type. */
export const COMPONENT_REGISTRY: Record<ComponentType, ComponentSpec> = {
  // ── Layout ──────────────────────────────────────────────────────────────
  Container: {
    category: 'Layout',
    label: 'Container',
    icon: '▭',
    description: 'A layout box that holds other components.',
    defaultProps: { tag: 'div' },
    defaultStyles: {
      display: 'flex',
      flexDirection: 'column',
      justifyContent: 'flex-start',
      alignItems: 'stretch',
      flexWrap: 'nowrap',
      gap: '12px',
      padding: '24px',
      minHeight: '80px',
      backgroundColor: '#ffffff',
      border: '1px dashed #cbd5e1',
      borderRadius: '8px',
    },
    contentFields: [],
  },
  Grid: {
    category: 'Layout',
    label: 'Grid',
    icon: '▦',
    description: 'A CSS grid container.',
    containerTag: 'div',
    defaultProps: {},
    defaultStyles: {
      display: 'grid',
      gridTemplateColumns: '1fr 1fr 1fr',
      gap: '16px',
      padding: '16px',
      minHeight: '80px',
    },
    contentFields: [],
  },
  Flex: {
    category: 'Layout',
    label: 'Flex',
    icon: '⬌',
    description: 'A flexbox row/column container.',
    containerTag: 'div',
    defaultProps: {},
    defaultStyles: {
      display: 'flex',
      flexDirection: 'row',
      gap: '12px',
      padding: '16px',
      minHeight: '60px',
    },
    contentFields: [],
  },
  Divider: {
    category: 'Layout',
    label: 'Divider',
    icon: '―',
    description: 'A horizontal rule.',
    defaultProps: {},
    defaultStyles: { border: 'none', borderTop: '1px solid $colors.border', margin: '16px 0' },
    contentFields: [],
    describe: () => el('hr', { className: 'bld-divider' }),
  },
  Spacer: {
    category: 'Layout',
    label: 'Spacer',
    icon: '␣',
    description: 'Empty vertical space.',
    defaultProps: {},
    defaultStyles: { height: '32px' },
    contentFields: [],
    describe: () => el('div', { className: 'bld-spacer', attrs: { 'aria-hidden': 'true' } }),
  },
  Hero: {
    category: 'Layout',
    label: 'Hero',
    icon: '▢',
    description: 'A flexible banner section that holds other components (e.g. heading + image).',
    containerTag: 'section',
    defaultProps: {},
    defaultStyles: {
      display: 'flex',
      flexDirection: 'row',
      flexWrap: 'wrap',
      alignItems: 'center',
      justifyContent: 'space-between',
      gap: '32px',
      padding: '64px 48px',
      minHeight: '280px',
      backgroundColor: '$colors.surface',
      borderRadius: '12px',
    },
    contentFields: [],
  },

  // ── Typography ──────────────────────────────────────────────────────────
  Heading: {
    category: 'Typography',
    label: 'Heading',
    icon: 'H',
    description: 'A title, rendered as an h1–h6.',
    defaultProps: { text: 'Heading', level: 1 },
    defaultStyles: { fontSize: '32px', fontWeight: 700, color: '$colors.text', margin: '0' },
    contentFields: [textField, { key: 'level', label: 'Level (1–6)', kind: 'number' }],
  },
  Text: {
    category: 'Typography',
    label: 'Text',
    icon: '¶',
    description: 'A short run of text.',
    defaultProps: { text: 'Some descriptive text goes here.' },
    defaultStyles: { fontSize: '16px', color: '$colors.text', lineHeight: '1.6', margin: '0' },
    contentFields: [textField],
  },
  Paragraph: {
    category: 'Typography',
    label: 'Paragraph',
    icon: '¶',
    description: 'A block paragraph of body copy.',
    defaultProps: { text: 'A longer paragraph of body copy that wraps across multiple lines.' },
    defaultStyles: { fontSize: '16px', color: '$colors.text', lineHeight: '1.7', margin: '0 0 16px' },
    contentFields: [textField],
    describe: (n) => el('p', { className: 'bld-paragraph', text: s(n, 'text') }),
  },
  Quote: {
    category: 'Typography',
    label: 'Quote',
    icon: '❝',
    description: 'A block quotation.',
    defaultProps: { text: 'The best way to predict the future is to invent it.', cite: 'Alan Kay' },
    defaultStyles: {
      borderLeft: '4px solid $colors.primary',
      paddingLeft: '16px',
      fontStyle: 'italic',
      color: '$colors.textMuted',
      margin: '0',
    },
    contentFields: [textField, { key: 'cite', label: 'Citation', kind: 'text' }],
    describe: (n) =>
      el('blockquote', {
        className: 'bld-quote',
        children: [
          el('p', { text: s(n, 'text') }),
          ...(s(n, 'cite') ? [el('cite', { text: s(n, 'cite') })] : []),
        ],
      }),
  },
  List: {
    category: 'Typography',
    label: 'List',
    icon: '☰',
    description: 'An ordered or unordered list.',
    defaultProps: { items: 'First item\nSecond item\nThird item', ordered: false },
    defaultStyles: { color: '$colors.text', lineHeight: '1.8', paddingLeft: '20px', margin: '0' },
    contentFields: [
      { key: 'items', label: 'Items (one per line)', kind: 'text' },
      { key: 'ordered', label: 'Ordered', kind: 'boolean' },
    ],
    describe: (n) =>
      el(n.props.ordered === true ? 'ol' : 'ul', {
        className: 'bld-list',
        children: items(n, 'items').map((item) => el('li', { text: item })),
      }),
  },

  // ── Media ───────────────────────────────────────────────────────────────
  Image: {
    category: 'Media',
    label: 'Image',
    icon: '🖼',
    description: 'A responsive image.',
    defaultProps: { src: 'https://placehold.co/400x240', alt: 'Placeholder image' },
    defaultStyles: { maxWidth: '100%', height: 'auto', borderRadius: '8px' },
    contentFields: [
      { key: 'src', label: 'Image URL', kind: 'url' },
      { key: 'alt', label: 'Alt text', kind: 'text' },
    ],
  },
  Video: {
    category: 'Media',
    label: 'Video',
    icon: '▶',
    description: 'An embedded video.',
    defaultProps: { src: '', poster: '' },
    defaultStyles: { width: '100%', borderRadius: '8px', backgroundColor: '#000' },
    contentFields: [
      { key: 'src', label: 'Video URL', kind: 'url' },
      { key: 'poster', label: 'Poster URL', kind: 'url' },
    ],
    describe: (n) =>
      el('video', {
        className: 'bld-video',
        attrs: { src: s(n, 'src'), poster: s(n, 'poster') || undefined, controls: true },
      }),
  },
  Icon: {
    category: 'Media',
    label: 'Icon',
    icon: '★',
    description: 'A glyph/icon.',
    defaultProps: { glyph: '★' },
    defaultStyles: { fontSize: '32px', color: '$colors.primary', lineHeight: '1' },
    contentFields: [{ key: 'glyph', label: 'Glyph', kind: 'text' }],
    describe: (n) => el('span', { className: 'bld-icon', attrs: { role: 'img' }, text: s(n, 'glyph', '★') }),
  },
  Avatar: {
    category: 'Media',
    label: 'Avatar',
    icon: '👤',
    description: 'A circular profile image.',
    defaultProps: { src: 'https://placehold.co/96', alt: 'Avatar' },
    defaultStyles: { width: '64px', height: '64px', borderRadius: '9999px', objectFit: 'cover' },
    contentFields: [
      { key: 'src', label: 'Image URL', kind: 'url' },
      { key: 'alt', label: 'Alt text', kind: 'text' },
    ],
    describe: (n) => el('img', { className: 'bld-avatar', attrs: { src: s(n, 'src'), alt: s(n, 'alt') } }),
  },

  // ── Forms ───────────────────────────────────────────────────────────────
  Form: {
    category: 'Forms',
    label: 'Form',
    icon: '⊡',
    description: 'A form container with submission + spam protection.',
    containerTag: 'form',
    defaultProps: { action: '', method: 'webhook', honeypotField: 'company' },
    defaultStyles: { display: 'flex', flexDirection: 'column', gap: '12px', padding: '16px' },
    contentFields: [
      { key: 'action', label: 'Submit URL', kind: 'url' },
      { key: 'method', label: 'Handler', kind: 'select', options: ['email', 'webhook', 'api'] },
    ],
  },
  Input: {
    category: 'Forms',
    label: 'Input',
    icon: '⌨',
    description: 'A text input field.',
    defaultProps: { placeholder: 'Enter text…', inputType: 'text' },
    defaultStyles: {
      padding: '10px 12px',
      border: '1px solid $colors.border',
      borderRadius: '6px',
      fontSize: '14px',
      width: '100%',
    },
    contentFields: [
      { key: 'placeholder', label: 'Placeholder', kind: 'text' },
      { key: 'inputType', label: 'Type', kind: 'select', options: ['text', 'email', 'password', 'number', 'tel'] },
    ],
    describe: (n) =>
      el('input', { className: 'bld-input', attrs: { type: s(n, 'inputType', 'text'), placeholder: s(n, 'placeholder') } }),
  },
  Textarea: {
    category: 'Forms',
    label: 'Textarea',
    icon: '▤',
    description: 'A multi-line text input.',
    defaultProps: { placeholder: 'Your message…', rows: 4 },
    defaultStyles: {
      padding: '10px 12px',
      border: '1px solid $colors.border',
      borderRadius: '6px',
      fontSize: '14px',
      width: '100%',
    },
    contentFields: [{ key: 'placeholder', label: 'Placeholder', kind: 'text' }],
    describe: (n) =>
      el('textarea', { className: 'bld-textarea', attrs: { placeholder: s(n, 'placeholder'), rows: Number(n.props.rows) || 4 } }),
  },
  Select: {
    category: 'Forms',
    label: 'Select',
    icon: '▾',
    description: 'A dropdown select.',
    defaultProps: { options: 'Option A\nOption B\nOption C' },
    defaultStyles: { padding: '10px 12px', border: '1px solid $colors.border', borderRadius: '6px', fontSize: '14px' },
    contentFields: [{ key: 'options', label: 'Options (one per line)', kind: 'text' }],
    describe: (n) =>
      el('select', { className: 'bld-select', children: items(n, 'options').map((o) => el('option', { text: o })) }),
  },
  Checkbox: {
    category: 'Forms',
    label: 'Checkbox',
    icon: '☑',
    description: 'A checkbox with a label.',
    defaultProps: { label: 'I agree', checked: false },
    defaultStyles: { display: 'inline-flex', gap: '8px', alignItems: 'center', color: '$colors.text' },
    contentFields: [
      { key: 'label', label: 'Label', kind: 'text' },
      { key: 'checked', label: 'Checked', kind: 'boolean' },
    ],
    describe: (n) =>
      el('label', {
        className: 'bld-check',
        children: [el('input', { attrs: { type: 'checkbox', checked: n.props.checked === true } }), el('span', { text: s(n, 'label') })],
      }),
  },
  Radio: {
    category: 'Forms',
    label: 'Radio',
    icon: '◉',
    description: 'A radio button with a label.',
    defaultProps: { label: 'Choose me', name: 'group' },
    defaultStyles: { display: 'inline-flex', gap: '8px', alignItems: 'center', color: '$colors.text' },
    contentFields: [{ key: 'label', label: 'Label', kind: 'text' }],
    describe: (n) =>
      el('label', {
        className: 'bld-radio',
        children: [el('input', { attrs: { type: 'radio', name: s(n, 'name', 'group') } }), el('span', { text: s(n, 'label') })],
      }),
  },
  Button: {
    category: 'Forms',
    label: 'Button',
    icon: '⬚',
    description: 'A call-to-action link styled as a button.',
    defaultProps: { text: 'Click me', href: '#' },
    defaultStyles: {
      display: 'inline-block',
      padding: '10px 20px',
      backgroundColor: '#2563eb',
      color: '#ffffff',
      borderRadius: '6px',
      fontWeight: 600,
      textDecoration: 'none',
    },
    contentFields: [textField, { key: 'href', label: 'Link URL', kind: 'url' }],
  },

  // ── Navigation ──────────────────────────────────────────────────────────
  Navbar: {
    category: 'Navigation',
    label: 'Navbar',
    icon: '☰',
    description: 'A top navigation bar (container).',
    containerTag: 'nav',
    defaultProps: {},
    defaultStyles: {
      display: 'flex',
      alignItems: 'center',
      gap: '24px',
      padding: '12px 24px',
      backgroundColor: '$colors.surface',
      borderBottom: '1px solid $colors.border',
    },
    contentFields: [],
  },
  Link: {
    category: 'Navigation',
    label: 'Link',
    icon: '🔗',
    description: 'A hyperlink.',
    defaultProps: { text: 'Learn more', href: '#' },
    defaultStyles: { color: '$colors.primary', textDecoration: 'underline' },
    contentFields: [textField, { key: 'href', label: 'URL', kind: 'url' }],
    describe: (n) => el('a', { className: 'bld-link', attrs: { href: s(n, 'href', '#') }, text: s(n, 'text', 'Link') }),
  },
  Breadcrumb: {
    category: 'Navigation',
    label: 'Breadcrumb',
    icon: '»',
    description: 'A breadcrumb trail.',
    defaultProps: { items: 'Home\nProducts\nDetails' },
    defaultStyles: { display: 'flex', gap: '8px', color: '$colors.textMuted', fontSize: '14px' },
    contentFields: [{ key: 'items', label: 'Crumbs (one per line)', kind: 'text' }],
    describe: (n) => {
      const crumbs = items(n, 'items');
      const children: VNode[] = [];
      crumbs.forEach((crumb, i) => {
        children.push(el('a', { attrs: { href: '#' }, text: crumb }));
        if (i < crumbs.length - 1) children.push(el('span', { attrs: { 'aria-hidden': 'true' }, text: '/' }));
      });
      return el('nav', { className: 'bld-breadcrumb', attrs: { 'aria-label': 'Breadcrumb' }, children });
    },
  },
  Pagination: {
    category: 'Navigation',
    label: 'Pagination',
    icon: '⋯',
    description: 'Page number navigation.',
    defaultProps: { pages: 5, current: 1 },
    defaultStyles: { display: 'flex', gap: '4px' },
    contentFields: [
      { key: 'pages', label: 'Pages', kind: 'number' },
      { key: 'current', label: 'Current', kind: 'number' },
    ],
    describe: (n) => {
      const pages = Math.max(1, Math.min(20, Number(n.props.pages) || 5));
      const current = Number(n.props.current) || 1;
      const children: VNode[] = [];
      for (let i = 1; i <= pages; i++) {
        children.push(
          el('a', {
            className: i === current ? 'is-current' : undefined,
            attrs: { href: '#', 'aria-current': i === current ? 'page' : undefined },
            text: String(i),
          }),
        );
      }
      return el('nav', { className: 'bld-pagination', attrs: { 'aria-label': 'Pagination' }, children });
    },
  },

  // ── Data ────────────────────────────────────────────────────────────────
  Card: {
    category: 'Data',
    label: 'Card',
    icon: '▢',
    description: 'A surface card (container).',
    containerTag: 'div',
    defaultProps: {},
    defaultStyles: {
      display: 'flex',
      flexDirection: 'column',
      gap: '12px',
      padding: '20px',
      backgroundColor: '$colors.surface',
      border: '1px solid $colors.border',
      borderRadius: '12px',
      boxShadow: '$shadows.md',
    },
    contentFields: [],
  },
  Table: {
    category: 'Data',
    label: 'Table',
    icon: '▦',
    description: 'A data table.',
    defaultProps: { headers: 'Name,Role,Status', rows: 'Ada,Engineer,Active\nGrace,Designer,Away' },
    defaultStyles: { width: '100%', borderCollapse: 'collapse', fontSize: '14px' },
    contentFields: [
      { key: 'headers', label: 'Headers (comma-separated)', kind: 'text' },
      { key: 'rows', label: 'Rows (comma cells, newline rows)', kind: 'text' },
    ],
    describe: (n) => {
      const headers = s(n, 'headers').split(',').map((h) => h.trim());
      const rows = items(n, 'rows').map((r) => r.split(',').map((c) => c.trim()));
      return el('table', {
        className: 'bld-table',
        children: [
          el('thead', { children: [el('tr', { children: headers.map((h) => el('th', { text: h })) })] }),
          el('tbody', {
            children: rows.map((cells) => el('tr', { children: cells.map((c) => el('td', { text: c })) })),
          }),
        ],
      });
    },
  },
  Badge: {
    category: 'Data',
    label: 'Badge',
    icon: '⬤',
    description: 'A small status badge.',
    defaultProps: { text: 'New' },
    defaultStyles: {
      display: 'inline-block',
      padding: '2px 10px',
      backgroundColor: '$colors.primary',
      color: '#ffffff',
      borderRadius: '9999px',
      fontSize: '12px',
      fontWeight: 600,
    },
    contentFields: [textField],
    describe: (n) => el('span', { className: 'bld-badge', text: s(n, 'text', 'Badge') }),
  },
  Progress: {
    category: 'Data',
    label: 'Progress',
    icon: '▬',
    description: 'A progress bar.',
    defaultProps: { value: 60 },
    defaultStyles: { width: '100%', height: '8px', backgroundColor: '$colors.border', borderRadius: '9999px', overflow: 'hidden' },
    contentFields: [{ key: 'value', label: 'Value (0–100)', kind: 'number' }],
    describe: (n) => {
      const value = Math.max(0, Math.min(100, Number(n.props.value) || 0));
      return el('div', {
        className: 'bld-progress',
        attrs: { role: 'progressbar', 'aria-valuenow': value, 'aria-valuemin': 0, 'aria-valuemax': 100 },
        children: [el('div', { className: 'bld-progress-fill', attrs: { style: `width:${String(value)}%` } })],
      });
    },
  },
  Accordion: {
    category: 'Data',
    label: 'Accordion',
    icon: '⊟',
    description: 'Collapsible sections.',
    defaultProps: { items: 'What is it?|A builder.\nIs it fast?|Very.' },
    defaultStyles: { border: '1px solid $colors.border', borderRadius: '8px', overflow: 'hidden' },
    contentFields: [{ key: 'items', label: 'Items (title|body per line)', kind: 'text' }],
    describe: (n) =>
      el('div', {
        className: 'bld-accordion',
        children: items(n, 'items').map((row, i) => {
          const [title, body] = row.split('|');
          return el('details', {
            attrs: { open: i === 0 },
            children: [el('summary', { text: (title ?? '').trim() }), el('div', { text: (body ?? '').trim() })],
          });
        }),
      }),
  },
  Tabs: {
    category: 'Data',
    label: 'Tabs',
    icon: '⊞',
    description: 'Tabbed panels.',
    defaultProps: { tabs: 'Overview|The overview.\nDetails|The details.' },
    defaultStyles: {},
    contentFields: [{ key: 'tabs', label: 'Tabs (label|content per line)', kind: 'text' }],
    describe: (n) => {
      const tabs = items(n, 'tabs').map((t) => t.split('|'));
      return el('div', {
        className: 'bld-tabs',
        children: [
          el('div', {
            className: 'bld-tab-list',
            attrs: { role: 'tablist' },
            children: tabs.map(([label], i) =>
              el('button', {
                className: i === 0 ? 'is-active' : undefined,
                attrs: { role: 'tab', 'aria-selected': i === 0 },
                text: (label ?? '').trim(),
              }),
            ),
          }),
          el('div', {
            className: 'bld-tab-panel',
            attrs: { role: 'tabpanel' },
            text: (tabs[0]?.[1] ?? '').trim(),
          }),
        ],
      });
    },
  },

  // ── Feedback ────────────────────────────────────────────────────────────
  Alert: {
    category: 'Feedback',
    label: 'Alert',
    icon: '⚠',
    description: 'An inline alert message.',
    defaultProps: { text: 'Heads up — something happened.', variant: 'info' },
    defaultStyles: {
      padding: '12px 16px',
      borderRadius: '8px',
      backgroundColor: '$colors.info',
      color: '#ffffff',
      fontSize: '14px',
    },
    contentFields: [
      textField,
      { key: 'variant', label: 'Variant', kind: 'select', options: ['info', 'success', 'warning', 'error'] },
    ],
    describe: (n) => el('div', { className: `bld-alert bld-alert-${s(n, 'variant', 'info')}`, attrs: { role: 'alert' }, text: s(n, 'text') }),
  },
  Toast: {
    category: 'Feedback',
    label: 'Toast',
    icon: '🔔',
    description: 'A transient notification (static preview).',
    defaultProps: { text: 'Saved successfully' },
    defaultStyles: {
      display: 'inline-flex',
      padding: '12px 16px',
      backgroundColor: '$colors.text',
      color: '$colors.background',
      borderRadius: '8px',
      boxShadow: '$shadows.lg',
      fontSize: '14px',
    },
    contentFields: [textField],
    describe: (n) => el('div', { className: 'bld-toast', attrs: { role: 'status' }, text: s(n, 'text') }),
  },
  Modal: {
    category: 'Feedback',
    label: 'Modal',
    icon: '⬚',
    description: 'A dialog surface (static preview).',
    defaultProps: { title: 'Dialog title', text: 'Dialog body content.' },
    defaultStyles: {
      maxWidth: '420px',
      padding: '24px',
      backgroundColor: '$colors.background',
      border: '1px solid $colors.border',
      borderRadius: '12px',
      boxShadow: '$shadows.lg',
    },
    contentFields: [
      { key: 'title', label: 'Title', kind: 'text' },
      textField,
    ],
    describe: (n) =>
      el('div', {
        className: 'bld-modal',
        attrs: { role: 'dialog', 'aria-label': s(n, 'title') },
        children: [el('h3', { text: s(n, 'title') }), el('p', { text: s(n, 'text') })],
      }),
  },
  Tooltip: {
    category: 'Feedback',
    label: 'Tooltip',
    icon: '💬',
    description: 'A label with a tooltip bubble (static preview).',
    defaultProps: { text: 'Hover me', tip: 'Helpful hint' },
    defaultStyles: { display: 'inline-block', position: 'relative' },
    contentFields: [
      textField,
      { key: 'tip', label: 'Tip', kind: 'text' },
    ],
    describe: (n) =>
      el('span', {
        className: 'bld-tooltip',
        children: [
          el('span', { className: 'bld-tooltip-target', text: s(n, 'text', 'Hover me') }),
          el('span', { className: 'bld-tooltip-bubble', attrs: { role: 'tooltip' }, text: s(n, 'tip') }),
        ],
      }),
  },
};

/** Look up a component spec. */
export function getComponentSpec(type: ComponentType): ComponentSpec {
  return COMPONENT_REGISTRY[type];
}

/** Whether a component type accepts children. */
export function isContainer(type: ComponentType): boolean {
  return CONTAINER_TYPES.has(type);
}

/** The tag a container type renders as (Container defers to `props.tag`). */
export function containerTagFor(node: ComponentNode): string {
  if (node.type === 'Container') {
    const tag = node.props.tag;
    return typeof tag === 'string' && tag ? tag : 'div';
  }
  return COMPONENT_REGISTRY[node.type].containerTag ?? 'div';
}
