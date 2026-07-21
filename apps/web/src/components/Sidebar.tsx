/**
 * @file Left rail of draggable component blocks with a search/filter box.
 * Each block is a `@dnd-kit` draggable tagged `source: 'sidebar'`; dropping it
 * on the canvas creates a new node (handled in {@link App}'s `onDragEnd`).
 */

import { useMemo, useState } from 'react';
import { useDraggable } from '@dnd-kit/core';
import { COMPONENT_CATEGORIES, COMPONENT_TYPES } from '@builder/core';
import { metaFor, specFor, pluginRegistry, customComponentType } from '../plugins/registry.js';
import { useEditorStore, type CustomComponentEntry } from '../stores/editorStore.js';
import { useToastStore } from '../stores/toastStore.js';
import { useConfirm } from '../hooks/useConfirm.js';
import { apiClient } from '../api/client.js';
import { buildSelectionDefinition } from '../utils/customComponentDefinition.js';
import type { ClipboardData } from '../utils/clipboard.js';
import { ComponentTree } from './ComponentTree.js';
import { AddCustomComponentMenu } from './AddCustomComponentMenu.js';
import { CollapsedRail, CollapseButton } from './CollapseToggle.js';

/** A single draggable block in the sidebar. */
function SidebarBlock({
  type,
  onEdit,
  onDelete,
}: {
  type: string;
  onEdit?: () => void;
  onDelete?: () => void;
}) {
  const blueprint = metaFor(type);
  const { attributes, listeners, setNodeRef, isDragging } = useDraggable({
    id: `block:${type}`,
    data: { source: 'sidebar', type },
  });

  return (
    <div className="group relative">
      <button
        ref={setNodeRef}
        {...listeners}
        {...attributes}
        data-block={type}
        title={blueprint.description}
        className={`flex w-full items-center gap-3 rounded-md border border-slate-200 dark:border-slate-700 bg-white px-3 py-2 text-left text-sm hover:border-blue-400 hover:bg-blue-50 dark:bg-slate-900 dark:hover:bg-blue-950 ${
          isDragging ? 'opacity-40' : ''
        }`}
        style={{ cursor: 'grab' }}
      >
        <span className="grid h-7 w-7 place-items-center rounded bg-slate-100 text-base dark:bg-slate-800">
          {blueprint.icon}
        </span>
        <span>
          <span className="block font-medium text-slate-800 dark:text-slate-100">{blueprint.label}</span>
          <span className="block text-[11px] text-slate-400 dark:text-slate-500">{blueprint.description}</span>
        </span>
      </button>
      {(onEdit ?? onDelete) && (
        <div className="absolute right-1.5 top-1.5 hidden gap-0.5 group-hover:flex">
          {onEdit && (
            <button
              type="button"
              aria-label={`Edit ${blueprint.label}`}
              title="Edit custom component"
              onClick={(e) => {
                e.stopPropagation();
                onEdit();
              }}
              className="grid h-5 w-5 place-items-center rounded text-slate-400 hover:bg-blue-50 hover:text-blue-600 dark:hover:bg-blue-950"
            >
              ✎
            </button>
          )}
          {onDelete && (
            <button
              type="button"
              aria-label={`Delete ${blueprint.label}`}
              title="Delete custom component"
              onClick={(e) => {
                e.stopPropagation();
                onDelete();
              }}
              className="grid h-5 w-5 place-items-center rounded text-slate-400 hover:bg-red-50 hover:text-red-500 dark:hover:bg-red-950"
            >
              ×
            </button>
          )}
        </div>
      )}
    </div>
  );
}

/** A Custom-tab row: the draggable block, plus an inline form to rename,
 * re-icon, or replace its saved content from the current canvas selection. */
function CustomComponentRow({ entry, onDelete }: { entry: CustomComponentEntry; onDelete: () => void }) {
  const [editing, setEditing] = useState(false);
  const [name, setName] = useState(entry.name);
  const [icon, setIcon] = useState(entry.icon);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const selectedId = useEditorStore((s) => s.selectedId);
  const document = useEditorStore((s) => s.document);
  const updateCustomComponentEntry = useEditorStore((s) => s.updateCustomComponentEntry);
  const showToast = useToastStore((s) => s.showToast);
  const { confirm, dialog } = useConfirm();

  const startEdit = () => {
    setName(entry.name);
    setIcon(entry.icon);
    setError(null);
    setEditing(true);
  };

  const save = async (replaceContent: boolean) => {
    const trimmed = name.trim();
    if (!trimmed) return;
    const ok = await confirm(
      replaceContent
        ? {
            title: 'Replace saved content?',
            message: `This overwrites what "${entry.name}" currently holds with the selected element. This can't be undone.`,
            confirmLabel: 'Replace content',
          }
        : {
            title: 'Save changes?',
            message: `Update "${entry.name}"'s name and icon.`,
            confirmLabel: 'Save',
            danger: false,
          },
    );
    if (!ok) return;

    const definition: ClipboardData | undefined =
      replaceContent && selectedId ? buildSelectionDefinition(document, selectedId) : undefined;
    setSaving(true);
    setError(null);
    try {
      const { customComponent } = await apiClient.updateCustomComponent(entry.id, {
        name: trimmed,
        icon,
        definition,
      });
      updateCustomComponentEntry(entry.id, {
        name: customComponent.name,
        icon: customComponent.icon,
        ...(definition ? { definition } : {}),
      });
      showToast('success', replaceContent ? `Replaced content for "${customComponent.name}".` : `Saved "${customComponent.name}".`);
      setEditing(false);
    } catch {
      setError('Could not save. Try again.');
      showToast('error', `Could not save "${entry.name}".`);
    } finally {
      setSaving(false);
    }
  };

  const onDeleteClick = async () => {
    const ok = await confirm({
      title: 'Delete custom component?',
      message: `"${entry.name}" will be permanently removed. This can't be undone.`,
      confirmLabel: 'Delete',
    });
    if (ok) onDelete();
  };

  if (!editing) {
    return (
      <>
        <SidebarBlock type={customComponentType(entry.id)} onEdit={startEdit} onDelete={() => void onDeleteClick()} />
        {dialog}
      </>
    );
  }

  return (
    <div className="rounded-md border border-blue-300 dark:border-blue-800 bg-white p-3 shadow-sm dark:bg-slate-900">
      <label className="mb-1 block text-[11px] font-medium text-slate-500 dark:text-slate-400">Name</label>
      <input
        autoFocus
        data-field="edit-custom-component-name"
        value={name}
        onChange={(e) => setName(e.target.value)}
        className="mb-2 w-full rounded border border-slate-200 dark:border-slate-700 bg-white px-2 py-1 text-sm outline-none focus:border-blue-400 dark:bg-slate-800 dark:text-slate-100"
      />
      <label className="mb-1 block text-[11px] font-medium text-slate-500 dark:text-slate-400">
        Icon <span className="font-normal text-slate-400 dark:text-slate-500">— shown next to it in the sidebar</span>
      </label>
      <input
        data-field="edit-custom-component-icon"
        value={icon}
        onChange={(e) => setIcon(e.target.value.slice(0, 4) || '⬚')}
        className="mb-2 w-16 rounded border border-slate-200 dark:border-slate-700 bg-white px-2 py-1 text-center text-lg outline-none focus:border-blue-400 dark:bg-slate-800 dark:text-slate-100"
      />
      <button
        type="button"
        data-action="replace-custom-component-content"
        disabled={!selectedId || saving}
        title={selectedId ? 'Replace the saved content with the current canvas selection' : 'Select something on the canvas first'}
        onClick={() => void save(true)}
        className="mb-2 w-full rounded border border-slate-200 dark:border-slate-700 px-2 py-1 text-left text-xs text-slate-600 hover:border-blue-400 hover:bg-blue-50 disabled:cursor-not-allowed disabled:opacity-40 dark:text-slate-300 dark:hover:bg-blue-950"
      >
        ⟳ Replace content with current selection
      </button>
      {error && <p className="mb-2 text-[11px] text-red-500 dark:text-red-400">{error}</p>}
      <div className="flex justify-end gap-2">
        <button
          type="button"
          onClick={() => setEditing(false)}
          className="rounded px-2 py-1 text-xs text-slate-500 hover:bg-slate-50 dark:text-slate-400 dark:hover:bg-slate-800"
        >
          Cancel
        </button>
        <button
          type="button"
          data-action="save-custom-component-edit"
          disabled={!name.trim() || saving}
          onClick={() => void save(false)}
          className="rounded bg-blue-600 px-2 py-1 text-xs font-medium text-white hover:bg-blue-700 disabled:opacity-40"
        >
          {saving ? 'Saving…' : 'Save'}
        </button>
      </div>
      {dialog}
    </div>
  );
}

/** Built-in categories only — the Custom tab renders custom components separately. */
const DEFAULT_CATEGORIES = COMPONENT_CATEGORIES.filter((c) => c !== 'Custom');

type SidebarTab = 'default' | 'custom';

/** The component palette sidebar. */
export function Sidebar() {
  const [collapsed, setCollapsed] = useState(false);
  const [query, setQuery] = useState('');
  const [tab, setTab] = useState<SidebarTab>('default');
  const customComponents = useEditorStore((s) => s.customComponents);
  const removeCustomComponentEntry = useEditorStore((s) => s.removeCustomComponentEntry);
  const showToast = useToastStore((s) => s.showToast);

  const filtered = useMemo(() => {
    // Built-ins plus any dev-registered plugin components (e.g. category
    // 'Custom' ones from the store below never match a `DEFAULT_CATEGORIES`
    // heading, so they simply don't render here — no separate exclusion needed).
    const all: string[] = [
      ...COMPONENT_TYPES,
      ...pluginRegistry.componentDefinitions().map((d) => d.type),
    ];
    const q = query.trim().toLowerCase();
    if (!q) return all;
    return all.filter((t) => {
      const meta = metaFor(t);
      return meta.label.toLowerCase().includes(q) || meta.description.toLowerCase().includes(q);
    });
    // `customComponents` isn't read directly, but registering one mutates the
    // plugin registry that this memo reads from — recompute when it changes.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [query, customComponents]);

  const filteredCustom = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return customComponents;
    return customComponents.filter((c) => c.name.toLowerCase().includes(q));
    // Registering a custom component mutates the plugin registry (read via
    // `specFor`/`metaFor` for its sidebar block), so this list must recompute
    // in step with `customComponents`, not just `query`.
  }, [query, customComponents]);

  const onDeleteCustomComponent = async (id: string, name: string) => {
    removeCustomComponentEntry(id);
    try {
      await apiClient.deleteCustomComponent(id);
      showToast('success', `Deleted "${name}".`);
    } catch {
      // The component stays removed locally (it's still gone from the sidebar
      // either way) but flag that the server-side delete didn't land.
      showToast('error', `Removed "${name}" locally, but the server delete failed.`);
    }
  };

  if (collapsed) {
    return <CollapsedRail side="left" label="Expand components panel" onExpand={() => setCollapsed(false)} />;
  }

  return (
    <aside className="flex w-64 flex-col border-r border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950">
      <div className="border-b border-slate-200 dark:border-slate-700 p-3">
        <div className="mb-2 flex items-center justify-between">
          <h2 className="text-xs font-semibold uppercase tracking-wide text-slate-500 dark:text-slate-400">Components</h2>
          <CollapseButton side="left" label="Collapse components panel" onCollapse={() => setCollapsed(true)} />
        </div>
        <input
          type="search"
          data-component-search
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          placeholder="Search components…"
          className="mb-2 w-full rounded border border-slate-200 dark:border-slate-700 bg-white px-2 py-1.5 text-sm outline-none focus:border-blue-400 dark:bg-slate-900 dark:text-slate-100"
        />
        <div className="flex rounded-md border border-slate-200 dark:border-slate-700 bg-white p-0.5 dark:bg-slate-900" role="tablist">
          {(['default', 'custom'] as const).map((t) => (
            <button
              key={t}
              type="button"
              role="tab"
              aria-selected={tab === t}
              data-tab={t}
              onClick={() => setTab(t)}
              className={`flex-1 rounded px-2 py-1 text-xs font-medium capitalize ${
                tab === t ? 'bg-blue-600 text-white' : 'text-slate-500 hover:bg-slate-50 dark:text-slate-400 dark:hover:bg-slate-800'
              }`}
            >
              {t} {t === 'custom' && customComponents.length > 0 ? `(${customComponents.length})` : ''}
            </button>
          ))}
        </div>
        {tab === 'custom' && <AddCustomComponentMenu />}
      </div>
      <div className="flex flex-1 flex-col gap-3 overflow-auto p-3">
        {tab === 'default' ? (
          filtered.length === 0 ? (
            <p className="text-sm text-slate-400 dark:text-slate-500">No components match “{query}”.</p>
          ) : (
            DEFAULT_CATEGORIES.map((category) => {
              const inCategory = filtered.filter((t) => specFor(t)?.category === category);
              if (inCategory.length === 0) return null;
              return (
                <div key={category} data-category={category} className="flex flex-col gap-1.5">
                  <h3 className="text-[10px] font-semibold uppercase tracking-wide text-slate-400 dark:text-slate-500">
                    {category}
                  </h3>
                  {inCategory.map((type) => (
                    <SidebarBlock key={type} type={type} />
                  ))}
                </div>
              )
            })
          )
        ) : filteredCustom.length === 0 ? (
          <p className="text-sm text-slate-400 dark:text-slate-500">
            {query ? `No custom components match “${query}”.` : 'No custom components yet.'}
          </p>
        ) : (
          <div className="flex flex-col gap-1.5">
            {filteredCustom.map((c) => (
              <CustomComponentRow
                key={c.id}
                entry={c}
                onDelete={() => void onDeleteCustomComponent(c.id, c.name)}
              />
            ))}
          </div>
        )}
        <ComponentTree />
      </div>
    </aside>
  );
}
