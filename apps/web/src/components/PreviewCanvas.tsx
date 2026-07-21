/**
 * @file Read-only preview (spec 5.1). Renders the current document with the
 * real `@builder/renderer` output inside a device-width `<iframe>`, so the
 * preview is byte-for-byte what publishing produces and its CSS is fully
 * isolated from the editor. Switching devices resizes the frame; the preview
 * updates live as the document changes.
 */

import { useMemo } from 'react';
import { DEVICE_PRESETS } from '@builder/core';
import { renderPage } from '@builder/renderer';
import { useEditorStore } from '../stores/editorStore.js';

/** Device toggle shown above the preview. */
function PreviewToolbar() {
  const device = useEditorStore((s) => s.device);
  const setDevice = useEditorStore((s) => s.setDevice);
  return (
    <div className="flex items-center gap-2 border-b border-slate-200 bg-white px-4 py-2 text-sm dark:border-slate-700 dark:bg-slate-900">
      <span className="text-xs font-semibold uppercase tracking-wide text-slate-400 dark:text-slate-500">Preview</span>
      <div className="flex items-center gap-1" role="group" aria-label="Preview device">
        {(Object.keys(DEVICE_PRESETS) as (keyof typeof DEVICE_PRESETS)[]).map((id) => (
          <button
            key={id}
            data-preview-device={id}
            aria-pressed={device === id}
            onClick={() => {
              setDevice(id);
            }}
            className={`rounded px-2 py-1 ${
              device === id ? 'bg-blue-600 text-white' : 'text-slate-600 hover:bg-slate-100 dark:text-slate-300 dark:hover:bg-slate-800'
            }`}
          >
            {DEVICE_PRESETS[id].label}
          </button>
        ))}
      </div>
    </div>
  );
}

/** The preview surface: a device-width iframe of the rendered document. */
export function PreviewCanvas() {
  const document = useEditorStore((s) => s.document);
  const device = useEditorStore((s) => s.device);
  const themePreset = useEditorStore((s) => s.themePreset);
  const themeMode = useEditorStore((s) => s.themeMode);

  // Re-render whenever the document or theme changes (live preview).
  const html = useMemo(
    () => renderPage({ name: 'Preview', slug: 'preview', document, meta: {} }, { themePreset, themeMode }),
    [document, themePreset, themeMode],
  );

  return (
    <div className="flex h-full flex-1 flex-col overflow-hidden bg-slate-100 dark:bg-slate-950">
      <PreviewToolbar />
      <div className="flex flex-1 justify-center overflow-auto p-8">
        <iframe
          title="Page preview"
          data-preview-frame
          srcDoc={html}
          style={{
            width: DEVICE_PRESETS[device].width,
            maxWidth: '100%',
            height: '100%',
            border: '1px solid #e2e8f0',
            borderRadius: 8,
            background: '#fff',
          }}
        />
      </div>
    </div>
  );
}
