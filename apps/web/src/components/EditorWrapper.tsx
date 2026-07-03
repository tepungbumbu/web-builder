/**
 * @file Wraps each rendered node with editor affordances: hover highlight,
 * selection border, a drag handle (to relocate existing nodes), and — for
 * containers — a droppable zone. It composes {@link ComponentRenderer} rather
 * than modifying it.
 */

import type { ReactNode } from 'react';
import { useDraggable, useDroppable } from '@dnd-kit/core';
import { isContainerType } from '../utils/tree.js';
import { useEditorStore } from '../stores/editorStore.js';
import { ComponentRenderer } from './ComponentRenderer.js';

/** Render a node id, recursing into children via the same wrapper. */
export function EditorWrapper({ id }: { id: string }) {
  const node = useEditorStore((s) => s.document.nodes[id]);
  const selectedIds = useEditorStore((s) => s.selectedIds);
  const hoveredId = useEditorStore((s) => s.hoveredId);
  const selectComponent = useEditorStore((s) => s.selectComponent);
  const hoverComponent = useEditorStore((s) => s.hoverComponent);

  const isContainer = node ? isContainerType(node.type) : false;
  const locked = node?.props.locked === true;
  const hidden = node?.props.hidden === true;
  const hovered = hoveredId === id;
  // A container whose child is hovered gets a subtle parent highlight (2.4).
  const isParentOfHovered = node !== undefined && hoveredId !== null && node.childIds.includes(hoveredId);

  // Drag handle for moving an existing node (disabled when the node is locked).
  const { attributes, listeners, setNodeRef: setDragRef } = useDraggable({
    id,
    data: { source: 'canvas', nodeId: id },
    disabled: locked,
  });

  // The container body is always a drop target that appends. Its DropSlots
  // provide precise positioning; because slots are small, `pointerWithin`
  // prefers them when hovered, and the body catches drops on padding/gaps.
  const { setNodeRef: setDropRef, isOver } = useDroppable({
    id: `droppable:${id}`,
    data: { parentId: id },
    disabled: !isContainer,
  });

  if (!node) return null;

  const isSelected = selectedIds.includes(id);
  const outline = isSelected
    ? '2px solid #2563eb'
    : hovered
      ? '2px solid #93c5fd'
      : isParentOfHovered
        ? '2px dashed #f59e0b'
        : '2px solid transparent';

  const renderChild = (childId: string): ReactNode => <EditorWrapper key={childId} id={childId} />;

  return (
    <div
      ref={isContainer ? setDropRef : undefined}
      data-component-id={id}
      data-component-type={node.type}
      data-selected={isSelected}
      style={{
        position: 'relative',
        outline,
        outlineOffset: '-2px',
        borderRadius: 4,
        opacity: hidden ? 0.4 : undefined,
        backgroundColor: isContainer && isOver ? 'rgba(37, 99, 235, 0.06)' : undefined,
        transition: 'outline-color 80ms ease',
      }}
      onMouseEnter={(e) => {
        e.stopPropagation();
        hoverComponent(id);
      }}
      onMouseLeave={(e) => {
        e.stopPropagation();
        hoverComponent(null);
      }}
      onClick={(e) => {
        e.stopPropagation();
        // Cmd/Ctrl+Click toggles; Shift+Click range-selects; else replace.
        const mode = e.metaKey || e.ctrlKey ? 'toggle' : e.shiftKey ? 'range' : 'replace';
        selectComponent(id, mode);
      }}
    >
      {(hovered || isSelected) && (
        <button
          ref={setDragRef}
          {...listeners}
          {...attributes}
          data-drag-handle={id}
          title="Drag to move"
          style={{
            position: 'absolute',
            top: -10,
            left: -2,
            zIndex: 10,
            fontSize: 10,
            lineHeight: 1,
            padding: '2px 4px',
            cursor: 'grab',
            border: 'none',
            borderRadius: 3,
            background: '#2563eb',
            color: '#fff',
          }}
          onClick={(e) => e.stopPropagation()}
        >
          ✥ {node.type}
        </button>
      )}
      <ComponentRenderer id={id} renderChild={renderChild} />
    </div>
  );
}
