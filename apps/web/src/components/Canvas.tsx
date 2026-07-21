/**
 * @file The editing surface: a device-width, zoomable frame with an 8px grid
 * background that acts as the root drop zone. Root-level nodes render here via
 * {@link EditorWrapper}.
 */

import { useDroppable } from '@dnd-kit/core';
import { CANVAS_GRID_SIZE, DEVICE_PRESETS, ZOOM_LEVELS } from '@builder/core';
import { useEditorStore } from '../stores/editorStore.js';
import { EditorWrapper } from './EditorWrapper.js';
import { interleaveSlots } from './DropSlot.js';

/** Zoom + device toggle controls, rendered above the canvas. */
function CanvasToolbar() {
  const zoom = useEditorStore((s) => s.zoom);
  const setZoom = useEditorStore((s) => s.setZoom);
  const device = useEditorStore((s) => s.device);
  const setDevice = useEditorStore((s) => s.setDevice);

  return (
    <div className="flex items-center gap-4 border-b border-slate-200 bg-white px-4 py-2 text-sm dark:border-slate-700 dark:bg-slate-900">
      <div className="flex items-center gap-1" role="group" aria-label="Device width">
        {(Object.keys(DEVICE_PRESETS) as (keyof typeof DEVICE_PRESETS)[]).map((id) => (
          <button
            key={id}
            data-device={id}
            aria-pressed={device === id}
            onClick={() => setDevice(id)}
            className={`rounded px-2 py-1 ${
              device === id ? 'bg-blue-600 text-white' : 'text-slate-600 hover:bg-slate-100 dark:text-slate-300 dark:hover:bg-slate-800'
            }`}
          >
            {DEVICE_PRESETS[id].label}
          </button>
        ))}
      </div>
      <div className="flex items-center gap-1" role="group" aria-label="Zoom">
        <span className="text-slate-400 dark:text-slate-500">Zoom</span>
        {ZOOM_LEVELS.map((z) => (
          <button
            key={z}
            data-zoom={z}
            aria-pressed={zoom === z}
            onClick={() => setZoom(z)}
            className={`rounded px-2 py-1 ${
              zoom === z ? 'bg-blue-600 text-white' : 'text-slate-600 hover:bg-slate-100 dark:text-slate-300 dark:hover:bg-slate-800'
            }`}
          >
            {Math.round(z * 100)}%
          </button>
        ))}
      </div>
    </div>
  );
}

/** The scrollable canvas area with the device frame and root drop zone. */
export function Canvas() {
  const rootIds = useEditorStore((s) => s.document.rootIds);
  const zoom = useEditorStore((s) => s.zoom);
  const device = useEditorStore((s) => s.device);
  const selectComponent = useEditorStore((s) => s.selectComponent);

  const { setNodeRef, isOver } = useDroppable({ id: 'droppable:root', data: { parentId: null } });

  // Grid lines and artboard background follow the active theme's tokens (the
  // same `--colors-*` vars ThemeStyle injects at `:root`), so the artboard
  // actually looks like the page being designed instead of staying fixed white.
  const gridBackground = {
    backgroundImage:
      'linear-gradient(to right, color-mix(in srgb, var(--colors-border) 50%, transparent) 1px, transparent 1px),' +
      'linear-gradient(to bottom, color-mix(in srgb, var(--colors-border) 50%, transparent) 1px, transparent 1px)',
    backgroundSize: `${CANVAS_GRID_SIZE}px ${CANVAS_GRID_SIZE}px`,
  };

  return (
    <div className="flex h-full flex-1 flex-col overflow-hidden bg-slate-100 dark:bg-slate-950">
      <CanvasToolbar />
      <div className="flex-1 overflow-auto p-8">
        <div
          className="mx-auto origin-top"
          style={{ width: DEVICE_PRESETS[device].width, transform: `scale(${zoom})` }}
        >
          <div
            ref={setNodeRef}
            data-canvas
            onClick={() => selectComponent(null)}
            className="min-h-[600px] rounded-lg shadow-sm"
            style={{
              ...gridBackground,
              backgroundColor: 'var(--colors-background)',
              outline: isOver ? '2px solid #2563eb' : '1px solid var(--colors-border)',
            }}
          >
            {rootIds.length === 0 ? (
              <div className="flex h-[600px] items-center justify-center text-slate-400 dark:text-slate-500">
                Drag a component from the left to begin
              </div>
            ) : (
              interleaveSlots(null, rootIds, (id) => <EditorWrapper key={id} id={id} />)
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
