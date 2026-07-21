/**
 * @file Editor shell. Owns the single `DndContext` and translates drag-end
 * events into store mutations: sidebar blocks become new nodes, existing nodes
 * are relocated. Layout is Topbar / [Sidebar | Canvas | PropertyPanel].
 */

import {
  DndContext,
  DragOverlay,
  PointerSensor,
  pointerWithin,
  useSensor,
  useSensors,
  type DragEndEvent,
  type DragStartEvent,
} from '@dnd-kit/core';
import { useEffect, useState } from 'react';
import { useEditorStore } from './stores/editorStore.js';
import { useAutosave } from './hooks/useAutosave.js';
import { useKeyboardShortcuts } from './hooks/useKeyboardShortcuts.js';
import { useBackendBootstrap } from './hooks/useBackendBootstrap.js';
import { metaFor, parseCustomComponentId } from './plugins/registry.js';
import { parseDragData, parseDropData, type DragData } from './utils/dnd.js';
import { Topbar } from './components/Topbar.js';
import { Sidebar } from './components/Sidebar.js';
import { Canvas } from './components/Canvas.js';
import { PropertyPanel } from './components/PropertyPanel.js';
import { PreviewCanvas } from './components/PreviewCanvas.js';
import { ThemeStyle } from './components/ThemeStyle.js';
import { ToastHost } from './components/ToastHost.js';

/** Root editor component. */
export function App() {
  useAutosave();
  useKeyboardShortcuts();
  useBackendBootstrap();
  const addComponent = useEditorStore((s) => s.addComponent);
  const addCustomComponentInstance = useEditorStore((s) => s.addCustomComponentInstance);
  const moveComponent = useEditorStore((s) => s.moveComponent);
  const mode = useEditorStore((s) => s.mode);
  const themeMode = useEditorStore((s) => s.themeMode);
  const [active, setActive] = useState<DragData | null>(null);

  // Drive the editor's own UI theme (Tailwind `dark:` variants) off the same
  // toggle that controls the design tokens used for canvas/preview/export.
  useEffect(() => {
    document.documentElement.classList.toggle('dark', themeMode === 'dark');
  }, [themeMode]);

  // Require a small drag distance so clicks (to select) aren't hijacked.
  const sensors = useSensors(useSensor(PointerSensor, { activationConstraint: { distance: 4 } }));

  const onDragStart = (event: DragStartEvent) => {
    setActive(parseDragData(event.active.data.current));
  };

  const onDragEnd = (event: DragEndEvent) => {
    setActive(null);
    const drag = parseDragData(event.active.data.current);
    if (!event.over || !drag) return;

    // The destination parent id and (optional) insertion index are carried on
    // the droppable's data (`null` parent = canvas root).
    const { parentId, index } = parseDropData(event.over.data.current);

    if (drag.source === 'sidebar') {
      const customId = parseCustomComponentId(drag.type);
      if (customId) {
        addCustomComponentInstance(customId, parentId, index);
      } else {
        addComponent(drag.type, parentId, index);
      }
    } else {
      moveComponent(drag.nodeId, parentId, index);
    }
  };

  return (
    <DndContext
      sensors={sensors}
      collisionDetection={pointerWithin}
      onDragStart={onDragStart}
      onDragEnd={onDragEnd}
      onDragCancel={() => setActive(null)}
    >
      <ThemeStyle />
      <div className="flex h-screen flex-col bg-white text-slate-900 dark:bg-slate-900 dark:text-slate-100">
        <Topbar />
        {mode === 'preview' ? (
          <PreviewCanvas />
        ) : (
          <div className="flex flex-1 overflow-hidden">
            <Sidebar />
            <Canvas />
            <PropertyPanel />
          </div>
        )}
      </div>

      <DragOverlay>
        {active ? (
          <div className="rounded border border-blue-400 bg-white px-3 py-2 text-sm shadow-lg dark:bg-slate-800 dark:text-slate-100">
            {active.source === 'sidebar' ? metaFor(active.type).label : 'Moving…'}
          </div>
        ) : null}
      </DragOverlay>
      <ToastHost />
    </DndContext>
  );
}
