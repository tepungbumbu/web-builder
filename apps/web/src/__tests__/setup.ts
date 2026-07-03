/**
 * @file Vitest global setup: adds jest-dom matchers and resets the editor
 * store + localStorage between tests so cases stay isolated.
 */

import '@testing-library/jest-dom/vitest';
import { afterEach, beforeEach } from 'vitest';
import { cleanup } from '@testing-library/react';
import { useEditorStore } from '../stores/editorStore.js';
import { createEmptyDocument } from '../utils/tree.js';

beforeEach(() => {
  localStorage.clear();
  useEditorStore.setState({
    document: createEmptyDocument(),
    selectedIds: [],
    selectedId: null,
    hoveredId: null,
    past: [],
    future: [],
    zoom: 1,
    device: 'desktop',
    mode: 'edit',
    themePreset: 'Modern',
    themeMode: 'light',
    pages: [{ id: 'home', name: 'Home', slug: 'index' }],
    currentPageId: 'home',
    pageDocs: {},
  });
});

afterEach(() => {
  cleanup();
});
