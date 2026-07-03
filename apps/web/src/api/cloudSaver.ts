/**
 * @file Debounced cloud auto-save controller (spec 4.4). Coalesces rapid edits
 * into one save 2s after the last change, exposes `saving`/`saved`/`error`
 * status for the UI indicator, and carries the last-known `updatedAt` so the
 * server can apply last-write-wins conflict resolution.
 */

import type { BuilderDocument } from '@builder/core';
import type { ApiClient } from './client.js';

/** Save indicator states. */
export type SaveStatus = 'idle' | 'saving' | 'saved' | 'error';

/** Debounced saver bound to a single page. */
export class CloudSaver {
  private timer: ReturnType<typeof setTimeout> | null = null;
  private pending: BuilderDocument | null = null;
  private lastUpdatedAt: string | undefined;
  private status: SaveStatus = 'idle';

  constructor(
    private readonly client: ApiClient,
    private readonly pageId: string,
    private readonly onStatus: (status: SaveStatus) => void,
    private readonly delayMs = 2000,
  ) {}

  /** Seed the last-known server timestamp (e.g. from the initial page load). */
  setBaseline(updatedAt: string): void {
    this.lastUpdatedAt = updatedAt;
  }

  /** Queue a document for saving; resets the debounce window. */
  queue(doc: BuilderDocument): void {
    this.pending = doc;
    if (this.timer) clearTimeout(this.timer);
    this.timer = setTimeout(() => void this.flush(), this.delayMs);
  }

  /** Save immediately (if there is anything pending). */
  async flush(): Promise<void> {
    if (this.timer) {
      clearTimeout(this.timer);
      this.timer = null;
    }
    const doc = this.pending;
    if (!doc) return;
    this.pending = null;
    this.setStatus('saving');
    try {
      const { page } = await this.client.savePage(this.pageId, doc, this.lastUpdatedAt);
      this.lastUpdatedAt = page.updatedAt;
      this.setStatus('saved');
    } catch {
      this.setStatus('error');
    }
  }

  /** Current status (for tests/introspection). */
  getStatus(): SaveStatus {
    return this.status;
  }

  private setStatus(status: SaveStatus): void {
    this.status = status;
    this.onStatus(status);
  }
}
