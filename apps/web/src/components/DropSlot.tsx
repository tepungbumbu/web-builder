/**
 * @file A thin droppable gap rendered between (and around) sibling components.
 * Dropping onto a slot inserts at that exact index; the slot shows a blue
 * placeholder line while a draggable hovers it. This implements spec 1.3's
 * "drop at specific index" + "visual placeholder showing drop target".
 */

/* eslint-disable react-refresh/only-export-components --
   This module intentionally colocates the DropSlot component with the
   interleaveSlots helper that arranges them; they are always used together. */
import { Fragment, type ReactNode } from 'react';
import { useDroppable } from '@dnd-kit/core';

/**
 * @param parentId - Parent whose children this slot inserts into (`null` = root).
 * @param index - Insertion index within the parent's children.
 */
export function DropSlot({ parentId, index }: { parentId: string | null; index: number }) {
  const { setNodeRef, isOver } = useDroppable({
    id: `slot:${parentId ?? 'root'}:${String(index)}`,
    data: { parentId, index },
  });

  return (
    <div
      ref={setNodeRef}
      data-drop-slot={index}
      data-drop-parent={parentId ?? 'root'}
      style={{
        height: isOver ? 10 : 8,
        margin: '-2px 0',
        borderRadius: 4,
        backgroundColor: isOver ? '#2563eb' : 'transparent',
        transition: 'background-color 80ms ease, height 80ms ease',
      }}
    />
  );
}

/**
 * Interleave {@link DropSlot}s around a list of children so a drag can land at
 * a precise index: slot 0, child 0, slot 1, child 1, …, slot N. Shared by
 * containers and the canvas root.
 *
 * @param parentId - Owner of the children (`null` = canvas root).
 * @param childIds - Ordered child ids.
 * @param renderChild - Renders a child element by id.
 */
export function interleaveSlots(
  parentId: string | null,
  childIds: string[],
  renderChild: (childId: string) => ReactNode,
): ReactNode {
  return (
    <>
      {childIds.map((childId, i) => (
        <Fragment key={childId}>
          <DropSlot parentId={parentId} index={i} />
          {renderChild(childId)}
        </Fragment>
      ))}
      <DropSlot parentId={parentId} index={childIds.length} />
    </>
  );
}
