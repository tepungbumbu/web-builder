/**
 * @file Multi-page management (spec 7.3): switch between pages, add a page, and
 * delete the current one. Documents are preserved per page by the store.
 */

import { useEditorStore } from '../stores/editorStore.js';
import { useConfirm } from '../hooks/useConfirm.js';

/** Page selector + add/delete controls, shown in the top bar. */
export function PageManager() {
  const pages = useEditorStore((s) => s.pages);
  const currentPageId = useEditorStore((s) => s.currentPageId);
  const switchPage = useEditorStore((s) => s.switchPage);
  const addPage = useEditorStore((s) => s.addPage);
  const deletePage = useEditorStore((s) => s.deletePage);
  const { confirm, dialog } = useConfirm();

  const onDeletePage = async () => {
    const page = pages.find((p) => p.id === currentPageId);
    const ok = await confirm({
      title: 'Delete page?',
      message: `“${page?.name ?? 'This page'}” and everything on it will be permanently removed. This can't be undone.`,
      confirmLabel: 'Delete page',
    });
    if (ok) deletePage(currentPageId);
  };

  return (
    <div className="flex items-center gap-1" data-page-manager>
      <select
        data-page-select
        aria-label="Current page"
        value={currentPageId}
        onChange={(e) => {
          switchPage(e.target.value);
        }}
        className="rounded border border-slate-200 bg-white px-2 py-1 text-xs text-slate-700 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200"
      >
        {pages.map((page) => (
          <option key={page.id} value={page.id}>
            {page.name}
          </option>
        ))}
      </select>
      <button
        data-action="add-page"
        aria-label="Add page"
        title="Add page"
        onClick={() => addPage(`Page ${String(pages.length + 1)}`)}
        className="rounded border border-slate-200 px-2 py-1 text-xs text-slate-600 hover:bg-slate-50 dark:border-slate-700 dark:text-slate-300 dark:hover:bg-slate-800"
      >
        +
      </button>
      <button
        data-action="delete-page"
        aria-label="Delete page"
        title="Delete page"
        disabled={pages.length <= 1}
        onClick={() => void onDeletePage()}
        className="rounded border border-slate-200 px-2 py-1 text-xs text-red-600 hover:bg-red-50 disabled:opacity-40 dark:border-slate-700 dark:text-red-400 dark:hover:bg-red-950"
      >
        🗑
      </button>
      {dialog}
    </div>
  );
}
