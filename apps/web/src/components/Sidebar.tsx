/**
 * @file Left rail of draggable component blocks with a search/filter box.
 * Each block is a `@dnd-kit` draggable tagged `source: 'sidebar'`; dropping it
 * on the canvas creates a new node (handled in {@link App}'s `onDragEnd`).
 */

import { useMemo, useState } from 'react';
import { useDraggable } from '@dnd-kit/core';
import { COMPONENT_CATEGORIES, COMPONENT_TYPES } from '@builder/core';
import { metaFor, specFor, pluginRegistry } from '../plugins/registry.js';
import { ComponentTree } from './ComponentTree.js';

/** A single draggable block in the sidebar. */
function SidebarBlock({ type }: { type: string }) {
  const blueprint = metaFor(type);
  const { attributes, listeners, setNodeRef, isDragging } = useDraggable({
    id: `block:${type}`,
    data: { source: 'sidebar', type },
  });

  return (
    <button
      ref={setNodeRef}
      {...listeners}
      {...attributes}
      data-block={type}
      title={blueprint.description}
      className={`flex w-full items-center gap-3 rounded-md border border-slate-200 bg-white px-3 py-2 text-left text-sm hover:border-blue-400 hover:bg-blue-50 ${
        isDragging ? 'opacity-40' : ''
      }`}
      style={{ cursor: 'grab' }}
    >
      <span className="grid h-7 w-7 place-items-center rounded bg-slate-100 text-base">
        {blueprint.icon}
      </span>
      <span>
        <span className="block font-medium text-slate-800">{blueprint.label}</span>
        <span className="block text-[11px] text-slate-400">{blueprint.description}</span>
      </span>
    </button>
  );
}

/** The component palette sidebar. */
export function Sidebar() {
  const [query, setQuery] = useState('');

  const filtered = useMemo(() => {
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
  }, [query]);

  return (
    <aside className="flex w-64 flex-col border-r border-slate-200 bg-slate-50">
      <div className="border-b border-slate-200 p-3">
        <h2 className="mb-2 text-xs font-semibold uppercase tracking-wide text-slate-500">
          Components
        </h2>
        <input
          type="search"
          data-component-search
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          placeholder="Search components…"
          className="w-full rounded border border-slate-200 px-2 py-1.5 text-sm outline-none focus:border-blue-400"
        />
      </div>
      <div className="flex flex-1 flex-col gap-3 overflow-auto p-3">
        {filtered.length === 0 ? (
          <p className="text-sm text-slate-400">No components match “{query}”.</p>
        ) : (
          COMPONENT_CATEGORIES.map((category) => {
            const inCategory = filtered.filter((t) => specFor(t)?.category === category);
            if (inCategory.length === 0) return null;
            return (
              <div key={category} data-category={category} className="flex flex-col gap-1.5">
                <h3 className="text-[10px] font-semibold uppercase tracking-wide text-slate-400">
                  {category}
                </h3>
                {inCategory.map((type) => (
                  <SidebarBlock key={type} type={type} />
                ))}
              </div>
            );
          })
        )}
        <ComponentTree />
      </div>
    </aside>
  );
}
