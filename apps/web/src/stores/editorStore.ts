/**
 * @file The editor's single source of truth: a Zustand store wrapping a
 * normalized {@link BuilderDocument}, selection, view state (zoom + device),
 * and undo/redo history. Document mutations funnel through one `commit` helper
 * so every change is recorded (and batchable) for undo/redo (spec 3.1).
 */

import { create } from 'zustand';
import type {
  Breakpoint,
  BuilderDocument,
  ComponentType,
  DeviceId,
  StyleMap,
  ZoomLevel,
} from '@builder/core';
import { resolveStyles } from '@builder/core';
import {
  addNode,
  moveNode,
  removeNode,
  updateNode,
  setNodeStyles,
  flattenIds,
  createEmptyDocument,
} from '../utils/tree.js';
import { createNode } from '../utils/componentDefaults.js';
import { pluginRegistry, registerCustomComponent, unregisterCustomComponent } from '../plugins/registry.js';
import { DEFAULT_HISTORY_LIMIT } from '../utils/history.js';
import {
  serializeSelection,
  pasteComponents,
  validateClipboard,
  type ClipboardData,
} from '../utils/clipboard.js';
import { readClipboard, writeClipboard } from '../utils/clipboardIO.js';

/** How a `selectComponent` call combines with the existing selection. */
export type SelectMode = 'replace' | 'toggle' | 'range';

/** Derive a unique, URL-safe slug from a page name (avoiding collisions). */
function pageSlug(name: string, existing: { id: string; slug: string }[], selfId?: string): string {
  const base =
    name
      .toLowerCase()
      .trim()
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/^-+|-+$/g, '')
      .slice(0, 60) || 'page';
  const taken = new Set(existing.filter((p) => p.id !== selfId).map((p) => p.slug));
  if (!taken.has(base)) return base;
  for (let i = 2; i < 1000; i++) {
    const candidate = `${base}-${String(i)}`;
    if (!taken.has(candidate)) return candidate;
  }
  return `${base}-${Date.now().toString(36)}`;
}

/** A page in a multi-page site (spec 7.3). */
export interface PageInfo {
  id: string;
  name: string;
  slug: string;
}

/** A user-created custom component: sidebar metadata plus its saved subtree. */
export interface CustomComponentEntry {
  /** Backend id (also embedded in `type` as `custom/${id}`). */
  id: string;
  name: string;
  icon: string;
  definition: ClipboardData;
}

/** Shape of the editor store: document + selection + view + history + actions. */
export interface EditorState {
  /** The normalized component document (the active page). */
  document: BuilderDocument;
  /** Pages in the site (spec 7.3). */
  pages: PageInfo[];
  /** Id of the page currently being edited. */
  currentPageId: string;
  /** Saved documents for pages other than the active one. */
  pageDocs: Record<string, BuilderDocument>;
  /** Selected node ids (order preserved; last is the "primary"). */
  selectedIds: string[];
  /** Primary selection (last selected), or `null`. Drives the property panel. */
  selectedId: string | null;
  /** Node id currently hovered (in canvas or tree), for cross-highlighting. */
  hoveredId: string | null;
  /** Canvas zoom multiplier. */
  zoom: ZoomLevel;
  /** Active device preset; also the responsive breakpoint being edited. */
  device: DeviceId;
  /** Editor vs. read-only preview mode (spec 5.1). */
  mode: 'edit' | 'preview';
  /** Active theme preset name (spec 6.3). */
  themePreset: string;
  /** Active colour mode (spec 6.3). */
  themeMode: 'light' | 'dark';

  /** User-created custom components available in the sidebar's Custom category. */
  customComponents: CustomComponentEntry[];
  /** Backend project these custom components are persisted to, once bootstrapped. */
  projectId: string | null;
  /** Whether the backend (for custom-component sync) is reachable. */
  backendStatus: 'connecting' | 'ready' | 'unavailable';

  /** Prior document snapshots for undo (oldest first). */
  past: BuilderDocument[];
  /** Undone snapshots for redo (next-to-redo first). */
  future: BuilderDocument[];
  /** Max retained undo steps. */
  historyLimit: number;
  /** Batch nesting depth; while > 0, mutations coalesce into one history step. */
  batchDepth: number;

  addComponent: (type: ComponentType, parentId: string | null, index?: number) => string;
  moveComponent: (id: string, parentId: string | null, index?: number) => void;
  updateComponent: (
    id: string,
    patch: { props?: Record<string, unknown>; styles?: StyleMap },
  ) => void;
  updateStyle: (id: string, patch: StyleMap, breakpoint?: Breakpoint) => void;
  deleteComponent: (id: string) => void;
  /** Delete every selected node (one undo step) and clear the selection. */
  deleteSelected: () => void;
  /** Duplicate the primary selection in place, after the original (spec 3.3). */
  duplicateSelected: () => void;
  /** Nudge every selected node's margin by (dx, dy) px (spec 3.4). */
  nudgeSelected: (dx: number, dy: number) => void;

  /** Copy the current selection to the clipboard (spec 3.2). */
  copySelected: () => Promise<void>;
  /** Cut the current selection (copy then delete). */
  cutSelected: () => Promise<void>;
  /** Paste clipboard contents into the primary container (or root). */
  paste: () => Promise<void>;

  /** Update the selection. `mode` controls replace/toggle/range behavior. */
  selectComponent: (id: string | null, mode?: SelectMode) => void;
  /** Select all siblings of the primary selection's parent (spec 3.4). */
  selectAll: () => void;
  /** Set the hovered node id (or `null`). */
  hoverComponent: (id: string | null) => void;

  /** Undo one step. */
  undo: () => void;
  /** Redo one step. */
  redo: () => void;
  /** Begin a batch: subsequent mutations record as a single undo step. */
  beginBatch: () => void;
  /** End the current batch. */
  endBatch: () => void;

  /** Replace the entire document and reset history (load/import). */
  setDocument: (doc: BuilderDocument) => void;
  setZoom: (zoom: ZoomLevel) => void;
  setDevice: (device: DeviceId) => void;
  /** Switch between edit and preview modes. */
  setMode: (mode: 'edit' | 'preview') => void;
  /** Set the active theme preset. */
  setThemePreset: (preset: string) => void;
  /** Set the active colour mode. */
  setThemeMode: (mode: 'light' | 'dark') => void;
  /** Add a new page and switch to it; returns its id (spec 7.3). */
  addPage: (name: string) => string;
  /** Switch the active page (saving the current one). */
  switchPage: (id: string) => void;
  /** Delete a page (never the last one). */
  deletePage: (id: string) => void;
  /** Rename a page and re-slug it. */
  renamePage: (id: string, name: string) => void;

  /** Set the backend project context once bootstrapped (or 'unavailable'). */
  setBackendContext: (projectId: string | null, status: 'connecting' | 'ready' | 'unavailable') => void;
  /** Replace the custom-component list wholesale (e.g. after loading from the API). */
  hydrateCustomComponents: (entries: CustomComponentEntry[]) => void;
  /** Register one newly-created custom component (optimistic add after saving). */
  addCustomComponentEntry: (entry: CustomComponentEntry) => void;
  /** Apply an edit (rename/re-icon/replace content) after saving it via the API. */
  updateCustomComponentEntry: (
    id: string,
    patch: Partial<Pick<CustomComponentEntry, 'name' | 'icon' | 'definition'>>,
  ) => void;
  /** Remove a custom component (after deleting it via the API). */
  removeCustomComponentEntry: (id: string) => void;
  /** Insert a custom component's saved subtree (fresh ids) at the given location. */
  addCustomComponentInstance: (customComponentId: string, parentId: string | null, index?: number) => void;
}

/** Keep only ids that still exist in the document. */
function pruneSelection(ids: string[], doc: BuilderDocument): string[] {
  return ids.filter((id) => doc.nodes[id] !== undefined);
}

export const useEditorStore = create<EditorState>((set, get) => {
  /**
   * Apply a document transform and record it in history (unless batching).
   * Returns the resulting document (post-transform).
   */
  const commit = (updater: (doc: BuilderDocument) => BuilderDocument): BuilderDocument => {
    let result: BuilderDocument = get().document;
    set((state) => {
      const next = updater(state.document);
      result = next;
      if (next === state.document) return {};
      if (state.batchDepth > 0) return { document: next };
      const past = [...state.past, state.document];
      while (past.length > state.historyLimit) past.shift();
      return { document: next, past, future: [] };
    });
    return result;
  };

  return {
    document: createEmptyDocument(),
    selectedIds: [],
    selectedId: null,
    hoveredId: null,
    zoom: 1,
    device: 'desktop',
    mode: 'edit',
    themePreset: 'Modern',
    themeMode: 'light',
    customComponents: [],
    projectId: null,
    backendStatus: 'connecting',
    pages: [{ id: 'home', name: 'Home', slug: 'index' }],
    currentPageId: 'home',
    pageDocs: {},
    past: [],
    future: [],
    historyLimit: DEFAULT_HISTORY_LIMIT,
    batchDepth: 0,

    addComponent: (type, parentId, index) => {
      const node = createNode(type, parentId);
      commit((doc) => addNode(doc, node, index));
      set({ selectedIds: [node.id], selectedId: node.id });
      // Notify plugins (spec 7.1 onComponentAdd hook).
      pluginRegistry.fireComponentAdd(node);
      return node.id;
    },

    moveComponent: (id, parentId, index) => {
      commit((doc) => moveNode(doc, id, parentId, index));
    },

    updateComponent: (id, patch) => {
      commit((doc) => updateNode(doc, id, patch));
    },

    updateStyle: (id, patch, breakpoint) => {
      const bp = breakpoint ?? get().device;
      commit((doc) => setNodeStyles(doc, id, bp, patch));
    },

    deleteComponent: (id) => {
      const next = commit((doc) => removeNode(doc, id));
      set((state) => {
        const ids = pruneSelection(state.selectedIds, next);
        return { selectedIds: ids, selectedId: ids.at(-1) ?? null };
      });
    },

    deleteSelected: () => {
      const { selectedIds } = get();
      if (selectedIds.length === 0) return;
      commit((doc) => selectedIds.reduce((d, id) => removeNode(d, id), doc));
      set({ selectedIds: [], selectedId: null });
    },

    duplicateSelected: () => {
      const { selectedId, document } = get();
      if (!selectedId) return;
      const node = document.nodes[selectedId];
      if (!node) return;
      const data = serializeSelection(document, [selectedId]);
      const { doc: nextDoc, newRootIds } = pasteComponents(document, data, node.parentId, node.order + 1);
      commit(() => nextDoc);
      set({ selectedIds: newRootIds, selectedId: newRootIds.at(-1) ?? null });
    },

    nudgeSelected: (dx, dy) => {
      const { selectedIds, device } = get();
      if (selectedIds.length === 0) return;
      commit((doc) =>
        selectedIds.reduce((d, id) => {
          const node = d.nodes[id];
          if (!node) return d;
          const cur = resolveStyles(node, device);
          const left = parseFloat(String(cur.marginLeft ?? '0')) || 0;
          const top = parseFloat(String(cur.marginTop ?? '0')) || 0;
          return setNodeStyles(d, id, device, {
            marginLeft: `${String(left + dx)}px`,
            marginTop: `${String(top + dy)}px`,
          });
        }, doc),
      );
    },

    copySelected: async () => {
      const { selectedIds, document } = get();
      if (selectedIds.length === 0) return;
      await writeClipboard(serializeSelection(document, selectedIds));
    },

    cutSelected: async () => {
      await get().copySelected();
      get().deleteSelected();
    },

    paste: async () => {
      const raw = await readClipboard();
      const data = validateClipboard(raw);
      if (!data) return;
      const { selectedId, document } = get();
      // Paste into the selected container, else the selection's parent, else root.
      const sel = selectedId ? document.nodes[selectedId] : undefined;
      const targetParent = sel
        ? sel.type === 'Container'
          ? sel.id
          : sel.parentId
        : null;
      const { doc: nextDoc, newRootIds } = pasteComponents(document, data, targetParent);
      commit(() => nextDoc);
      set({ selectedIds: newRootIds, selectedId: newRootIds.at(-1) ?? null });
    },

    selectComponent: (id, mode = 'replace') => {
      if (id === null) {
        set({ selectedIds: [], selectedId: null });
        return;
      }
      set((state) => {
        if (mode === 'toggle') {
          const has = state.selectedIds.includes(id);
          const ids = has ? state.selectedIds.filter((x) => x !== id) : [...state.selectedIds, id];
          return { selectedIds: ids, selectedId: has ? (ids.at(-1) ?? null) : id };
        }
        if (mode === 'range' && state.selectedId) {
          const order = flattenIds(state.document);
          const a = order.indexOf(state.selectedId);
          const b = order.indexOf(id);
          if (a !== -1 && b !== -1) {
            const [lo, hi] = a < b ? [a, b] : [b, a];
            return { selectedIds: order.slice(lo, hi + 1), selectedId: id };
          }
        }
        return { selectedIds: [id], selectedId: id };
      });
    },

    selectAll: () => {
      const { selectedId, document } = get();
      const parentId = selectedId ? (document.nodes[selectedId]?.parentId ?? null) : null;
      const ids = parentId === null ? document.rootIds : (document.nodes[parentId]?.childIds ?? []);
      set({ selectedIds: [...ids], selectedId: ids.at(-1) ?? null });
    },

    hoverComponent: (id) => set({ hoveredId: id }),

    undo: () => {
      set((state) => {
        const previous = state.past.at(-1);
        if (previous === undefined) return {};
        const selectedIds = pruneSelection(state.selectedIds, previous);
        return {
          document: previous,
          past: state.past.slice(0, -1),
          future: [state.document, ...state.future],
          selectedIds,
          selectedId: selectedIds.at(-1) ?? null,
        };
      });
    },

    redo: () => {
      set((state) => {
        const next = state.future.at(0);
        if (next === undefined) return {};
        const selectedIds = pruneSelection(state.selectedIds, next);
        return {
          document: next,
          past: [...state.past, state.document],
          future: state.future.slice(1),
          selectedIds,
          selectedId: selectedIds.at(-1) ?? null,
        };
      });
    },

    beginBatch: () => {
      set((state) => {
        if (state.batchDepth > 0) return { batchDepth: state.batchDepth + 1 };
        const past = [...state.past, state.document];
        while (past.length > state.historyLimit) past.shift();
        return { batchDepth: 1, past, future: [] };
      });
    },

    endBatch: () => {
      set((state) => {
        const depth = Math.max(0, state.batchDepth - 1);
        if (depth > 0) return { batchDepth: depth };
        // If the batch made no change, drop the snapshot pushed at beginBatch.
        const last = state.past.at(-1);
        if (last === state.document) return { batchDepth: 0, past: state.past.slice(0, -1) };
        return { batchDepth: 0 };
      });
    },

    setDocument: (doc) =>
      set({ document: doc, selectedIds: [], selectedId: null, past: [], future: [] }),
    setZoom: (zoom) => set({ zoom }),
    setDevice: (device) => set({ device }),
    setMode: (mode) => set({ mode, selectedIds: [], selectedId: null }),
    setThemePreset: (themePreset) => set({ themePreset }),
    setThemeMode: (themeMode) => set({ themeMode }),

    addPage: (name) => {
      const id = crypto.randomUUID();
      const slug = pageSlug(name, get().pages);
      set((state) => {
        // Save the active page's doc, then open the new empty page.
        const pageDocs = { ...state.pageDocs, [state.currentPageId]: state.document };
        return {
          pages: [...state.pages, { id, name, slug }],
          pageDocs,
          currentPageId: id,
          document: createEmptyDocument(),
          past: [],
          future: [],
          selectedIds: [],
          selectedId: null,
        };
      });
      return id;
    },

    switchPage: (id) => {
      const state = get();
      if (id === state.currentPageId || !state.pages.some((p) => p.id === id)) return;
      const pageDocs = { ...state.pageDocs, [state.currentPageId]: state.document };
      const document = pageDocs[id] ?? createEmptyDocument();
      const rest = { ...pageDocs };
      Reflect.deleteProperty(rest, id);
      set({
        pageDocs: rest,
        document,
        currentPageId: id,
        past: [],
        future: [],
        selectedIds: [],
        selectedId: null,
      });
    },

    deletePage: (id) => {
      const state = get();
      if (state.pages.length <= 1) return; // keep at least one page
      const pages = state.pages.filter((p) => p.id !== id);
      const pageDocs = { ...state.pageDocs };
      Reflect.deleteProperty(pageDocs, id);
      if (id === state.currentPageId) {
        const next = pages[0];
        if (!next) return;
        set({
          pages,
          pageDocs: (() => {
            const rest = { ...pageDocs };
            Reflect.deleteProperty(rest, next.id);
            return rest;
          })(),
          currentPageId: next.id,
          document: pageDocs[next.id] ?? createEmptyDocument(),
          past: [],
          future: [],
          selectedIds: [],
          selectedId: null,
        });
      } else {
        set({ pages, pageDocs });
      }
    },

    renamePage: (id, name) => {
      set((state) => ({
        pages: state.pages.map((p) => (p.id === id ? { ...p, name, slug: pageSlug(name, state.pages, id) } : p)),
      }));
    },

    setBackendContext: (projectId, backendStatus) => set({ projectId, backendStatus }),

    hydrateCustomComponents: (entries) => {
      for (const entry of entries) registerCustomComponent(entry.id, entry.name, entry.icon);
      set({ customComponents: entries });
    },

    addCustomComponentEntry: (entry) => {
      registerCustomComponent(entry.id, entry.name, entry.icon);
      set((state) => ({ customComponents: [...state.customComponents, entry] }));
    },

    updateCustomComponentEntry: (id, patch) => {
      let nextEntry: CustomComponentEntry | undefined;
      set((state) => ({
        customComponents: state.customComponents.map((c) => {
          if (c.id !== id) return c;
          nextEntry = { ...c, ...patch };
          return nextEntry;
        }),
      }));
      // The plugin registry's sidebar metadata is separate from this list, so
      // a name/icon change needs a re-register (it has no in-place update).
      if (nextEntry && (patch.name !== undefined || patch.icon !== undefined)) {
        unregisterCustomComponent(id);
        registerCustomComponent(id, nextEntry.name, nextEntry.icon);
      }
    },

    removeCustomComponentEntry: (id) => {
      unregisterCustomComponent(id);
      set((state) => ({ customComponents: state.customComponents.filter((c) => c.id !== id) }));
    },

    addCustomComponentInstance: (customComponentId, parentId, index) => {
      const entry = get().customComponents.find((c) => c.id === customComponentId);
      if (!entry) return;
      const { document } = get();
      const { doc: nextDoc, newRootIds } = pasteComponents(document, entry.definition, parentId, index);
      commit(() => nextDoc);
      set({ selectedIds: newRootIds, selectedId: newRootIds.at(-1) ?? null });
    },
  };
});
