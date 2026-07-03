/**
 * @file Application top bar: branding, undo/redo, and export/import JSON.
 */

import { useRef } from 'react';
import { THEME_PRESETS } from '@builder/core';
import { useEditorStore } from '../stores/editorStore.js';
import { exportToFile, importFromJson } from '../utils/persistence.js';
import { PageManager } from './PageManager.js';

/** Top bar with history and file controls. */
export function Topbar() {
  const document = useEditorStore((s) => s.document);
  const setDocument = useEditorStore((s) => s.setDocument);
  const undo = useEditorStore((s) => s.undo);
  const redo = useEditorStore((s) => s.redo);
  const canUndo = useEditorStore((s) => s.past.length > 0);
  const canRedo = useEditorStore((s) => s.future.length > 0);
  const mode = useEditorStore((s) => s.mode);
  const setMode = useEditorStore((s) => s.setMode);
  const themePreset = useEditorStore((s) => s.themePreset);
  const setThemePreset = useEditorStore((s) => s.setThemePreset);
  const themeMode = useEditorStore((s) => s.themeMode);
  const setThemeMode = useEditorStore((s) => s.setThemeMode);
  const fileInput = useRef<HTMLInputElement>(null);

  const onImport = async (file: File) => {
    const text = await file.text();
    const doc = importFromJson(text);
    if (doc) setDocument(doc);
    else alert('That file is not a valid builder document.');
  };

  return (
    <header className="flex items-center justify-between border-b border-slate-200 bg-white px-4 py-2">
      <div className="flex items-center gap-2">
        <span className="text-sm font-semibold text-slate-800">Web Builder</span>
        <span className="rounded bg-slate-100 px-1.5 py-0.5 text-[10px] font-medium text-slate-500">
          Phase 7 · Advanced
        </span>
        <span className="mx-1 h-5 w-px bg-slate-200" />
        <PageManager />
      </div>
      <div className="flex items-center gap-2 text-sm">
        <select
          data-theme-preset
          aria-label="Theme preset"
          value={themePreset}
          onChange={(e) => {
            setThemePreset(e.target.value);
          }}
          className="rounded border border-slate-200 px-2 py-1 text-slate-600"
        >
          {Object.keys(THEME_PRESETS).map((name) => (
            <option key={name} value={name}>
              {name}
            </option>
          ))}
        </select>
        <button
          data-action="toggle-theme-mode"
          aria-label="Toggle dark mode"
          aria-pressed={themeMode === 'dark'}
          title={themeMode === 'dark' ? 'Switch to light' : 'Switch to dark'}
          onClick={() => {
            setThemeMode(themeMode === 'dark' ? 'light' : 'dark');
          }}
          className="rounded border border-slate-200 px-2 py-1 text-slate-600 hover:bg-slate-50"
        >
          {themeMode === 'dark' ? '☀' : '☾'}
        </button>
        <span className="mx-1 h-5 w-px bg-slate-200" />
        <button
          data-action="toggle-preview"
          aria-pressed={mode === 'preview'}
          onClick={() => {
            setMode(mode === 'preview' ? 'edit' : 'preview');
          }}
          className={`rounded border px-3 py-1 font-medium ${
            mode === 'preview'
              ? 'border-blue-600 bg-blue-600 text-white'
              : 'border-slate-200 text-slate-600 hover:bg-slate-50'
          }`}
        >
          {mode === 'preview' ? '✎ Edit' : '▶ Preview'}
        </button>
        <span className="mx-1 h-5 w-px bg-slate-200" />
        <button
          data-action="undo"
          aria-label="Undo"
          title="Undo (⌘Z)"
          disabled={!canUndo}
          onClick={() => {
            undo();
          }}
          className="rounded border border-slate-200 px-2 py-1 text-slate-600 hover:bg-slate-50 disabled:opacity-40"
        >
          ↶
        </button>
        <button
          data-action="redo"
          aria-label="Redo"
          title="Redo (⌘⇧Z)"
          disabled={!canRedo}
          onClick={() => {
            redo();
          }}
          className="rounded border border-slate-200 px-2 py-1 text-slate-600 hover:bg-slate-50 disabled:opacity-40"
        >
          ↷
        </button>
        <span className="mx-1 h-5 w-px bg-slate-200" />
        <button
          data-action="import"
          aria-label="Import document"
          onClick={() => fileInput.current?.click()}
          className="rounded border border-slate-200 px-3 py-1 text-slate-600 hover:bg-slate-50"
        >
          Import
        </button>
        <button
          data-action="export"
          aria-label="Export document"
          onClick={() => exportToFile(document)}
          className="rounded bg-blue-600 px-3 py-1 font-medium text-white hover:bg-blue-700"
        >
          Export
        </button>
        <input
          ref={fileInput}
          type="file"
          accept="application/json"
          className="hidden"
          onChange={(e) => {
            const file = e.target.files?.[0];
            if (file) void onImport(file);
            e.target.value = '';
          }}
        />
      </div>
    </header>
  );
}
