/**
 * @file Layers tree (spec 2.4 + 3.6): shows the hierarchy with indentation,
 * expand/collapse for containers, click-to-select (with Cmd/Shift modifiers),
 * hover cross-highlighting, and per-node visibility (eye) and lock toggles.
 */

import { useState } from 'react';
import { useEditorStore } from '../stores/editorStore.js';
import { metaFor } from '../plugins/registry.js';

/** A single tree row plus its (optionally collapsed) descendants. */
function TreeNode({
  id,
  depth,
  collapsed,
  toggleCollapse,
}: {
  id: string;
  depth: number;
  collapsed: Set<string>;
  toggleCollapse: (id: string) => void;
}) {
  const node = useEditorStore((s) => s.document.nodes[id]);
  const selectedIds = useEditorStore((s) => s.selectedIds);
  const hoveredId = useEditorStore((s) => s.hoveredId);
  const selectComponent = useEditorStore((s) => s.selectComponent);
  const hoverComponent = useEditorStore((s) => s.hoverComponent);
  const updateComponent = useEditorStore((s) => s.updateComponent);
  if (!node) return null;

  const isSelected = selectedIds.includes(id);
  const isHovered = hoveredId === id;
  const hasChildren = node.childIds.length > 0;
  const isCollapsed = collapsed.has(id);
  const hidden = node.props.hidden === true;
  const locked = node.props.locked === true;

  return (
    <div role="treeitem" aria-selected={isSelected} aria-expanded={hasChildren ? !isCollapsed : undefined}>
      <div
        data-tree-item={id}
        data-tree-depth={depth}
        onMouseEnter={() => {
          hoverComponent(id);
        }}
        onMouseLeave={() => {
          hoverComponent(null);
        }}
        style={{ paddingLeft: 4 + depth * 14 }}
        className={`flex items-center gap-1 rounded py-1 pr-1 text-xs ${
          isSelected
            ? 'bg-blue-600 text-white'
            : isHovered
              ? 'bg-blue-50 text-slate-700 dark:bg-blue-950 dark:text-slate-200'
              : 'text-slate-600 hover:bg-slate-100 dark:text-slate-300 dark:hover:bg-slate-800'
        }`}
      >
        <button
          type="button"
          aria-label={isCollapsed ? 'Expand' : 'Collapse'}
          data-tree-toggle={id}
          onClick={() => {
            toggleCollapse(id);
          }}
          className="w-3 shrink-0 text-[9px] opacity-70"
          style={{ visibility: hasChildren ? 'visible' : 'hidden' }}
        >
          {isCollapsed ? '▶' : '▼'}
        </button>
        <button
          type="button"
          data-tree-select={id}
          onClick={(e) => {
            const mode = e.metaKey || e.ctrlKey ? 'toggle' : e.shiftKey ? 'range' : 'replace';
            selectComponent(id, mode);
          }}
          className="flex min-w-0 flex-1 items-center gap-2 text-left"
        >
          <span className="opacity-70">{metaFor(node.type).icon}</span>
          <span className="truncate">{node.type}</span>
        </button>
        <button
          type="button"
          data-tree-visibility={id}
          aria-label={hidden ? 'Show' : 'Hide'}
          aria-pressed={hidden}
          title={hidden ? 'Show' : 'Hide'}
          onClick={() => {
            updateComponent(id, { props: { hidden: !hidden } });
          }}
          className="shrink-0 px-1 opacity-70 hover:opacity-100"
        >
          {hidden ? '🚫' : '👁'}
        </button>
        <button
          type="button"
          data-tree-lock={id}
          aria-label={locked ? 'Unlock' : 'Lock'}
          aria-pressed={locked}
          title={locked ? 'Unlock' : 'Lock'}
          onClick={() => {
            updateComponent(id, { props: { locked: !locked } });
          }}
          className="shrink-0 px-1 opacity-70 hover:opacity-100"
        >
          {locked ? '🔒' : '🔓'}
        </button>
      </div>
      {hasChildren &&
        !isCollapsed &&
        node.childIds.map((childId) => (
          <TreeNode
            key={childId}
            id={childId}
            depth={depth + 1}
            collapsed={collapsed}
            toggleCollapse={toggleCollapse}
          />
        ))}
    </div>
  );
}

/** The layers/tree panel. */
export function ComponentTree() {
  const rootIds = useEditorStore((s) => s.document.rootIds);
  const [collapsed, setCollapsed] = useState<Set<string>>(new Set());

  const toggleCollapse = (id: string) => {
    setCollapsed((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  };

  return (
    <div className="flex flex-col border-t border-slate-200 dark:border-slate-700" data-component-tree>
      <h2 className="px-3 pt-3 text-xs font-semibold uppercase tracking-wide text-slate-500 dark:text-slate-400">
        Layers
      </h2>
      <div role="tree" aria-label="Component layers" className="flex flex-col gap-0.5 overflow-auto p-2">
        {rootIds.length === 0 ? (
          <p className="px-1 text-xs text-slate-400 dark:text-slate-500">No components yet.</p>
        ) : (
          rootIds.map((id) => (
            <TreeNode key={id} id={id} depth={0} collapsed={collapsed} toggleCollapse={toggleCollapse} />
          ))
        )}
      </div>
    </div>
  );
}
