/**
 * @file Hook that (a) hydrates the store from localStorage once on mount and
 * (b) debounces autosave of the document back to localStorage on every change.
 */

import { useEffect, useRef } from 'react';
import { AUTOSAVE_INTERVAL_MS } from '@builder/core';
import { useEditorStore } from '../stores/editorStore.js';
import { loadFromStorage, saveToStorage } from '../utils/persistence.js';

/**
 * Wire up load-on-mount and debounced autosave. Call once, high in the tree.
 */
export function useAutosave(): void {
  const document = useEditorStore((s) => s.document);
  const setDocument = useEditorStore((s) => s.setDocument);
  const hydrated = useRef(false);

  // Load persisted document once, before the first autosave can fire.
  useEffect(() => {
    if (hydrated.current) return;
    hydrated.current = true;
    setDocument(loadFromStorage());
  }, [setDocument]);

  // Debounced save whenever the document changes (post-hydration).
  useEffect(() => {
    if (!hydrated.current) return;
    const timer = setTimeout(() => saveToStorage(document), AUTOSAVE_INTERVAL_MS);
    return () => clearTimeout(timer);
  }, [document]);
}
