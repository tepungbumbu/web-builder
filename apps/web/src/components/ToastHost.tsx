/**
 * @file Renders queued toasts (see `toastStore`) fixed to the bottom-right.
 * Mount once, high in the tree.
 */

import { useToastStore } from '../stores/toastStore.js';

export function ToastHost() {
  const toasts = useToastStore((s) => s.toasts);
  const dismissToast = useToastStore((s) => s.dismissToast);

  if (toasts.length === 0) return null;

  return (
    <div className="fixed bottom-4 right-4 z-[60] flex flex-col gap-2">
      {toasts.map((t) => (
        <div
          key={t.id}
          role="status"
          data-toast={t.type}
          className={`flex items-center gap-2 rounded-md px-3 py-2 text-sm text-white shadow-lg ${
            t.type === 'success' ? 'bg-emerald-600' : 'bg-red-600'
          }`}
        >
          <span aria-hidden="true">{t.type === 'success' ? '✓' : '⚠'}</span>
          <span>{t.message}</span>
          <button
            type="button"
            aria-label="Dismiss"
            onClick={() => dismissToast(t.id)}
            className="ml-1 text-white/70 hover:text-white"
          >
            ×
          </button>
        </div>
      ))}
    </div>
  );
}
