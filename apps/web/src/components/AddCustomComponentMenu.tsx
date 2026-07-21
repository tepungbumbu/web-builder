/**
 * @file The sidebar's "+ Custom" trigger: lets a user turn either the current
 * canvas selection or a blank starter layout into a reusable custom
 * component, no code required. Saved via the API and immediately available
 * as a draggable block in the sidebar's Custom category.
 */

import { useState } from 'react';
import { useEditorStore } from '../stores/editorStore.js';
import { apiClient } from '../api/client.js';
import {
  buildBlankDefinition,
  buildSelectionDefinition,
  type BlankLayoutKind,
} from '../utils/customComponentDefinition.js';
import type { ClipboardData } from '../utils/clipboard.js';

const BLANK_LAYOUTS: { kind: BlankLayoutKind; label: string }[] = [
  { kind: 'flex-row', label: 'Row' },
  { kind: 'flex-column', label: 'Column' },
  { kind: 'grid', label: 'Grid' },
  { kind: 'empty', label: 'Empty' },
];

type MenuStep = 'closed' | 'pick' | 'form';
type Source = 'selection' | BlankLayoutKind;

export function AddCustomComponentMenu() {
  const backendStatus = useEditorStore((s) => s.backendStatus);
  const projectId = useEditorStore((s) => s.projectId);
  const selectedId = useEditorStore((s) => s.selectedId);
  const document = useEditorStore((s) => s.document);
  const addCustomComponentEntry = useEditorStore((s) => s.addCustomComponentEntry);

  const [step, setStep] = useState<MenuStep>('closed');
  const [source, setSource] = useState<Source>('selection');
  const [name, setName] = useState('');
  const [icon, setIcon] = useState('⬚');
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  if (backendStatus !== 'ready' || !projectId) return null;

  const canSaveSelection = selectedId !== null;

  const close = () => {
    setStep('closed');
    setError(null);
    setName('');
    setIcon('⬚');
  };

  const save = async () => {
    const trimmed = name.trim();
    if (!trimmed) return;
    const definition: ClipboardData | null =
      source === 'selection'
        ? selectedId
          ? buildSelectionDefinition(document, selectedId)
          : null
        : buildBlankDefinition(source);
    if (!definition) return;

    setSaving(true);
    setError(null);
    try {
      const { customComponent } = await apiClient.createCustomComponent(projectId, trimmed, icon, definition);
      addCustomComponentEntry({
        id: customComponent.id,
        name: customComponent.name,
        icon: customComponent.icon,
        definition,
      });
      close();
    } catch {
      setError('Could not save. Try again.');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="relative">
      <button
        type="button"
        data-action="add-custom-component"
        title="Add custom component"
        onClick={() => setStep(step === 'closed' ? 'pick' : 'closed')}
        className="w-full rounded border border-slate-200 dark:border-slate-700 px-2 py-1.5 text-xs font-medium text-slate-600 hover:bg-slate-50 dark:text-slate-300 dark:hover:bg-slate-800"
      >
        + Custom component
      </button>

      {step === 'pick' && (
        <div className="absolute left-0 top-full z-10 mt-1 w-56 rounded-md border border-slate-200 dark:border-slate-700 bg-white p-2 shadow-lg dark:bg-slate-800">
          <button
            type="button"
            data-action="save-selection-as-component"
            disabled={!canSaveSelection}
            onClick={() => {
              setSource('selection');
              setStep('form');
            }}
            className="block w-full rounded px-2 py-1.5 text-left text-sm hover:bg-slate-50 disabled:cursor-not-allowed disabled:opacity-40 dark:text-slate-200 dark:hover:bg-slate-700"
          >
            Save selection as component
          </button>
          <p className="px-2 pb-1 text-[11px] text-slate-400 dark:text-slate-500">
            {canSaveSelection ? 'Saves the selected element and its children.' : 'Select something on the canvas first.'}
          </p>
          <div className="my-1 h-px bg-slate-100 dark:bg-slate-700" />
          <p className="px-2 pb-1 text-[10px] font-semibold uppercase tracking-wide text-slate-400 dark:text-slate-500">Or start blank</p>
          <div className="grid grid-cols-2 gap-1 px-2 pb-1">
            {BLANK_LAYOUTS.map((l) => (
              <button
                key={l.kind}
                type="button"
                onClick={() => {
                  setSource(l.kind);
                  setStep('form');
                }}
                className="rounded border border-slate-200 dark:border-slate-700 px-2 py-1 text-xs hover:border-blue-400 hover:bg-blue-50 dark:text-slate-200 dark:hover:bg-blue-950"
              >
                {l.label}
              </button>
            ))}
          </div>
        </div>
      )}

      {step === 'form' && (
        <div className="absolute left-0 top-full z-10 mt-1 w-56 rounded-md border border-slate-200 dark:border-slate-700 bg-white p-3 shadow-lg dark:bg-slate-800">
          <label className="mb-1 block text-[11px] font-medium text-slate-500 dark:text-slate-400">Name</label>
          <input
            autoFocus
            data-field="custom-component-name"
            value={name}
            onChange={(e) => setName(e.target.value)}
            placeholder="e.g. Promo banner"
            className="mb-2 w-full rounded border border-slate-200 dark:border-slate-700 bg-white px-2 py-1 text-sm outline-none focus:border-blue-400 dark:bg-slate-900 dark:text-slate-100"
          />
          <label className="mb-1 block text-[11px] font-medium text-slate-500 dark:text-slate-400">
            Icon <span className="font-normal text-slate-400 dark:text-slate-500">— shown next to it in the sidebar</span>
          </label>
          <input
            data-field="custom-component-icon"
            value={icon}
            onChange={(e) => setIcon(e.target.value.slice(0, 4) || '⬚')}
            placeholder="e.g. 🎯"
            className="mb-3 w-16 rounded border border-slate-200 dark:border-slate-700 bg-white px-2 py-1 text-center text-lg outline-none focus:border-blue-400 dark:bg-slate-900 dark:text-slate-100"
          />
          {error && <p className="mb-2 text-[11px] text-red-500 dark:text-red-400">{error}</p>}
          <div className="flex justify-end gap-2">
            <button type="button" onClick={close} className="rounded px-2 py-1 text-xs text-slate-500 hover:bg-slate-50 dark:text-slate-400 dark:hover:bg-slate-700">
              Cancel
            </button>
            <button
              type="button"
              data-action="save-custom-component"
              disabled={!name.trim() || saving}
              onClick={() => void save()}
              className="rounded bg-blue-600 px-2 py-1 text-xs font-medium text-white hover:bg-blue-700 disabled:opacity-40"
            >
              {saving ? 'Saving…' : 'Save'}
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
