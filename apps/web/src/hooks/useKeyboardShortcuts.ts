/**
 * @file Global keyboard shortcuts (spec 3.4). Attaches a single `keydown`
 * listener and dispatches to store actions. Shortcuts are suppressed while the
 * user is typing in a form field so property-panel editing is never hijacked
 * (Escape still works, to blur/deselect).
 */

import { useEffect } from 'react';
import { useEditorStore } from '../stores/editorStore.js';

/** True if the event target is a text-entry element we must not hijack. */
function isEditable(target: EventTarget | null): boolean {
  if (!(target instanceof HTMLElement)) return false;
  const tag = target.tagName;
  return tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT' || target.isContentEditable;
}

/** Install the editor's global keyboard shortcuts for the lifetime of the app. */
export function useKeyboardShortcuts(): void {
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      const store = useEditorStore.getState();
      const mod = e.metaKey || e.ctrlKey;

      // Escape always deselects, even from a focused field.
      if (e.key === 'Escape') {
        store.selectComponent(null);
        if (isEditable(e.target)) (e.target as HTMLElement).blur();
        return;
      }
      if (isEditable(e.target)) return;

      if (mod && e.key.toLowerCase() === 'z') {
        e.preventDefault();
        if (e.shiftKey) store.redo();
        else store.undo();
        return;
      }
      if (mod && e.key.toLowerCase() === 'y') {
        e.preventDefault();
        store.redo();
        return;
      }
      if (mod && e.key.toLowerCase() === 'c') {
        void store.copySelected();
        return;
      }
      if (mod && e.key.toLowerCase() === 'x') {
        void store.cutSelected();
        return;
      }
      if (mod && e.key.toLowerCase() === 'v') {
        void store.paste();
        return;
      }
      if (mod && e.key.toLowerCase() === 'd') {
        e.preventDefault();
        store.duplicateSelected();
        return;
      }
      if (mod && e.key.toLowerCase() === 'a') {
        e.preventDefault();
        store.selectAll();
        return;
      }
      if (e.key === 'Delete' || e.key === 'Backspace') {
        e.preventDefault();
        store.deleteSelected();
        return;
      }

      // Arrow-key nudge: 1px, or 10px with Shift (spec 3.4).
      const step = e.shiftKey ? 10 : 1;
      const nudges: Record<string, [number, number]> = {
        ArrowLeft: [-step, 0],
        ArrowRight: [step, 0],
        ArrowUp: [0, -step],
        ArrowDown: [0, step],
      };
      const delta = nudges[e.key];
      if (delta && store.selectedIds.length > 0) {
        e.preventDefault();
        store.nudgeSelected(delta[0], delta[1]);
      }
    };

    window.addEventListener('keydown', onKeyDown);
    return () => {
      window.removeEventListener('keydown', onKeyDown);
    };
  }, []);
}
