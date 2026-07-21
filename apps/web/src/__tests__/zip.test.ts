/**
 * @file Tests for the dependency-free ZIP writer: round-trips the archive by
 * parsing the local file headers back out (there's no unzip library in this
 * project to compare against, so this is a self-consistency check of the
 * format we write).
 */

import { describe, it, expect } from 'vitest';
import { buildZip } from '../utils/zip.js';

/** jsdom's `Blob` doesn't implement `.arrayBuffer()`; `FileReader` does. */
function readBlobBytes(blob: Blob): Promise<Uint8Array> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(new Uint8Array(reader.result as ArrayBuffer));
    reader.onerror = () => reject(new Error('FileReader failed'));
    reader.readAsArrayBuffer(blob);
  });
}

/** Minimal STORE-only ZIP reader: walks local file headers directly. */
async function readZipEntries(blob: Blob): Promise<{ path: string; content: string }[]> {
  const bytes = await readBlobBytes(blob);
  const view = new DataView(bytes.buffer);
  const decoder = new TextDecoder();
  const entries: { path: string; content: string }[] = [];
  let offset = 0;

  while (offset < bytes.length && view.getUint32(offset, true) === 0x04034b50) {
    const compressedSize = view.getUint32(offset + 18, true);
    const nameLength = view.getUint16(offset + 26, true);
    const extraLength = view.getUint16(offset + 28, true);
    const nameStart = offset + 30;
    const dataStart = nameStart + nameLength + extraLength;
    const path = decoder.decode(bytes.subarray(nameStart, nameStart + nameLength));
    const content = decoder.decode(bytes.subarray(dataStart, dataStart + compressedSize));
    entries.push({ path, content });
    offset = dataStart + compressedSize;
  }
  return entries;
}

describe('buildZip', () => {
  it('round-trips file paths and contents', async () => {
    const files = [
      { path: 'index.html', content: '<!doctype html><html></html>' },
      { path: 'css/main.css', content: ':root { --color: red; }' },
      { path: 'js/components/navbar.js', content: "export function initNavbar() {}\n" },
    ];
    const blob = buildZip(files);
    expect(blob.type).toBe('application/zip');

    const entries = await readZipEntries(blob);
    expect(entries).toEqual(files);
  });

  it('produces an empty-but-valid archive for no files', async () => {
    const blob = buildZip([]);
    const bytes = await readBlobBytes(blob);
    // Just the 22-byte End Of Central Directory record.
    expect(bytes.length).toBe(22);
    const view = new DataView(bytes.buffer);
    expect(view.getUint32(0, true)).toBe(0x06054b50);
  });

  it('handles unicode filenames and content', async () => {
    const files = [{ path: 'café/日本語.txt', content: 'héllo 世界' }];
    const entries = await readZipEntries(buildZip(files));
    expect(entries).toEqual(files);
  });
});
