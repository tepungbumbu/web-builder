/**
 * @file Tests for localStorage persistence and JSON import/export round-trips.
 */

import { describe, it, expect } from 'vitest';
import { STORAGE_KEY } from '@builder/core';
import { createNode } from '../utils/componentDefaults.js';
import { addNode, createEmptyDocument } from '../utils/tree.js';
import {
  saveToStorage,
  loadFromStorage,
  importFromJson,
} from '../utils/persistence.js';

/** Build a small valid document for round-trip tests. */
function sampleDoc() {
  const node = createNode('Heading', null);
  return addNode(createEmptyDocument(), node);
}

describe('persistence', () => {
  it('saves to and loads from localStorage', () => {
    const doc = sampleDoc();
    saveToStorage(doc);
    expect(localStorage.getItem(STORAGE_KEY)).not.toBeNull();
    const loaded = loadFromStorage();
    expect(loaded.rootIds).toEqual(doc.rootIds);
  });

  it('returns an empty document when storage is empty', () => {
    const loaded = loadFromStorage();
    expect(loaded.rootIds).toEqual([]);
    expect(loaded.nodes).toEqual({});
  });

  it('falls back to empty document on corrupt storage', () => {
    localStorage.setItem(STORAGE_KEY, '{ not valid json');
    expect(loadFromStorage().rootIds).toEqual([]);
  });

  it('imports a valid JSON document', () => {
    const doc = sampleDoc();
    const imported = importFromJson(JSON.stringify(doc));
    expect(imported).not.toBeNull();
    expect(imported?.rootIds).toEqual(doc.rootIds);
  });

  it('rejects an invalid JSON document', () => {
    expect(importFromJson('{"version":99}')).toBeNull();
    expect(importFromJson('nonsense')).toBeNull();
  });
});
