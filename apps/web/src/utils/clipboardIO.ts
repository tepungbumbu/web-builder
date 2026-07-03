/**
 * @file Reads/writes the builder clipboard. Prefers the async OS clipboard
 * (`navigator.clipboard`) for true cross-tab/app support, and mirrors to
 * localStorage as a fallback for browsers/contexts where clipboard access is
 * denied (e.g. tests, insecure origins).
 */

import type { ClipboardData } from './clipboard.js';

/** localStorage mirror key for cross-tab paste when the OS clipboard is blocked. */
const CLIPBOARD_KEY = 'builder:clipboard:v1';

/** Serialize and store clipboard data to the OS clipboard and localStorage. */
export async function writeClipboard(data: ClipboardData): Promise<void> {
  const json = JSON.stringify(data);
  try {
    localStorage.setItem(CLIPBOARD_KEY, json);
  } catch {
    // localStorage unavailable — ignore.
  }
  try {
    await navigator.clipboard.writeText(json);
  } catch {
    // Clipboard API unavailable/denied — the localStorage mirror covers paste.
  }
}

/**
 * Read the builder clipboard, preferring the OS clipboard and falling back to
 * the localStorage mirror. Returns parsed-but-unvalidated JSON (validate with
 * `validateClipboard` before use).
 */
export async function readClipboard(): Promise<unknown> {
  try {
    const text = await navigator.clipboard.readText();
    if (text) return JSON.parse(text);
  } catch {
    // Fall through to the localStorage mirror.
  }
  try {
    const text = localStorage.getItem(CLIPBOARD_KEY);
    if (text) return JSON.parse(text);
  } catch {
    // Nothing usable.
  }
  return null;
}
