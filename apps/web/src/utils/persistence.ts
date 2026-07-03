/**
 * @file localStorage persistence plus JSON file import/export for the
 * editor document. All reads are validated with the `@builder/core` Zod
 * schema so corrupt or hand-edited data never crashes the editor.
 */

import type { BuilderDocument } from '@builder/core';
import { STORAGE_KEY, safeParseDocument } from '@builder/core';
import { createEmptyDocument } from './tree.js';

/**
 * Persist a document to localStorage. Silently no-ops if storage is
 * unavailable (e.g. private mode, quota exceeded) so autosave never throws.
 *
 * @param doc - Document to persist.
 */
export function saveToStorage(doc: BuilderDocument): void {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(doc));
  } catch {
    // Storage unavailable — autosave is best-effort.
  }
}

/**
 * Load and validate the persisted document from localStorage.
 *
 * @returns The stored document, or an empty document if absent/invalid.
 */
export function loadFromStorage(): BuilderDocument {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return createEmptyDocument();
    const parsed = safeParseDocument(JSON.parse(raw));
    return parsed ?? createEmptyDocument();
  } catch {
    return createEmptyDocument();
  }
}

/**
 * Trigger a browser download of the document as a formatted JSON file.
 *
 * @param doc - Document to export.
 * @param filename - Download filename (defaults to `builder-export.json`).
 */
export function exportToFile(doc: BuilderDocument, filename = 'builder-export.json'): void {
  const blob = new Blob([JSON.stringify(doc, null, 2)], { type: 'application/json' });
  const url = URL.createObjectURL(blob);
  const anchor = document.createElement('a');
  anchor.href = url;
  anchor.download = filename;
  // The anchor must be in the DOM for the download to fire in some browsers.
  document.body.appendChild(anchor);
  anchor.click();
  anchor.remove();
  // Defer revocation so the browser has time to start the download.
  setTimeout(() => {
    URL.revokeObjectURL(url);
  }, 0);
}

/**
 * Parse and validate a JSON string as a document (for file import).
 *
 * @param json - Raw JSON text.
 * @returns The validated document, or `null` if the text is not a valid document.
 */
export function importFromJson(json: string): BuilderDocument | null {
  try {
    return safeParseDocument(JSON.parse(json));
  } catch {
    return null;
  }
}
