/**
 * @file Tests for the API client (mocked fetch) and the debounced CloudSaver
 * status transitions (spec 4.4).
 */

import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { ApiClient, ApiError } from '../api/client.js';
import { CloudSaver, type SaveStatus } from '../api/cloudSaver.js';
import { createEmptyDocument } from '../utils/tree.js';

describe('ApiClient', () => {
  beforeEach(() => {
    vi.restoreAllMocks();
  });

  it('attaches a CSRF token to mutating requests', async () => {
    const fetchMock = vi
      .fn()
      // ensureCsrf
      .mockResolvedValueOnce({ json: () => Promise.resolve({ token: 'tok123' }) })
      // createProject
      .mockResolvedValueOnce({ ok: true, text: () => Promise.resolve('{"project":{"id":"1","name":"X","slug":"x"}}') });
    vi.stubGlobal('fetch', fetchMock);

    const client = new ApiClient('http://api');
    const res = await client.createProject('X');
    expect(res.project.id).toBe('1');
    const [, init] = fetchMock.mock.calls[1] as [string, RequestInit];
    expect((init.headers as Record<string, string>)['x-csrf-token']).toBe('tok123');
    expect(init.credentials).toBe('include');
  });

  it('throws ApiError on non-2xx responses', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn().mockResolvedValue({ ok: false, status: 401, statusText: 'Unauthorized', text: () => Promise.resolve('{"error":"Unauthorized"}') }),
    );
    const client = new ApiClient();
    await expect(client.listProjects()).rejects.toBeInstanceOf(ApiError);
  });
});

describe('CloudSaver', () => {
  beforeEach(() => {
    vi.useFakeTimers();
  });
  afterEach(() => {
    vi.useRealTimers();
  });

  it('debounces edits and transitions saving → saved with last-write-wins timestamp', async () => {
    const savePage = vi.fn().mockResolvedValue({ page: { updatedAt: '2026-01-02T00:00:00.000Z' }, conflict: false });
    const client = { savePage } as unknown as ApiClient;
    const statuses: SaveStatus[] = [];
    const saver = new CloudSaver(client, 'page-1', (s) => statuses.push(s), 2000);
    saver.setBaseline('2026-01-01T00:00:00.000Z');

    // Two rapid edits collapse into a single save.
    saver.queue(createEmptyDocument());
    saver.queue(createEmptyDocument());
    expect(savePage).not.toHaveBeenCalled();

    await vi.advanceTimersByTimeAsync(2000);
    expect(savePage).toHaveBeenCalledTimes(1);
    // First call sent the seeded baseline timestamp.
    expect(savePage).toHaveBeenNthCalledWith(1, 'page-1', expect.anything(), '2026-01-01T00:00:00.000Z');
    expect(statuses).toEqual(['saving', 'saved']);

    // A subsequent save uses the server's returned timestamp (LWW).
    saver.queue(createEmptyDocument());
    await vi.advanceTimersByTimeAsync(2000);
    expect(savePage).toHaveBeenNthCalledWith(2, 'page-1', expect.anything(), '2026-01-02T00:00:00.000Z');
  });

  it('reports error status when the save fails', async () => {
    const client = { savePage: vi.fn().mockRejectedValue(new Error('network')) } as unknown as ApiClient;
    let status: SaveStatus = 'idle';
    const saver = new CloudSaver(client, 'p', (s) => (status = s), 500);
    saver.queue(createEmptyDocument());
    await vi.advanceTimersByTimeAsync(500);
    expect(status).toBe('error');
  });
});
