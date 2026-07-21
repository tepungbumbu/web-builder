/**
 * @file Tests that deleting a custom component from the sidebar asks for
 * confirmation first, and reports the outcome via a toast.
 */

import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, fireEvent, waitFor } from '@testing-library/react';
import { DndContext } from '@dnd-kit/core';
import { useEditorStore } from '../stores/editorStore.js';
import { useToastStore } from '../stores/toastStore.js';
import { Sidebar } from '../components/Sidebar.js';
import { buildBlankDefinition } from '../utils/customComponentDefinition.js';

function renderSidebar() {
  return render(
    <DndContext>
      <Sidebar />
    </DndContext>,
  );
}

/** Stubs fetch: the CSRF endpoint always succeeds; every other call resolves
 * with the given outcome — regardless of whether `ApiClient` reuses a cached
 * CSRF token (skipping that call) on a later test in this file. */
function stubFetch(ok: boolean): void {
  vi.stubGlobal(
    'fetch',
    vi.fn((url: string) => {
      if (typeof url === 'string' && url.includes('/auth/csrf')) {
        return Promise.resolve({ ok: true, json: () => Promise.resolve({ token: 'test-csrf-token' }) });
      }
      return Promise.resolve(
        ok
          ? { ok: true, text: () => Promise.resolve('{"ok":true}') }
          : { ok: false, status: 500, statusText: 'err', text: () => Promise.resolve('{"error":"boom"}') },
      );
    }),
  );
}

describe('Custom component delete confirmation', () => {
  beforeEach(() => {
    vi.unstubAllGlobals();
    useToastStore.setState({ toasts: [] });
  });

  it('asks for confirmation, deletes via the API, and toasts success', async () => {
    const definition = buildBlankDefinition('flex-row');
    useEditorStore.getState().addCustomComponentEntry({ id: 'del-1', name: 'Delete Me', icon: '⬚', definition });
    stubFetch(true);

    const { container } = renderSidebar();
    fireEvent.click(container.querySelector('[data-tab="custom"]')!);
    fireEvent.click(container.querySelector('[aria-label="Delete Delete Me"]')!);

    // Still present until the dialog is confirmed.
    expect(useEditorStore.getState().customComponents.some((c) => c.id === 'del-1')).toBe(true);

    fireEvent.click(container.querySelector('[data-action="confirm-ok"]')!);
    await waitFor(() =>
      expect(useEditorStore.getState().customComponents.some((c) => c.id === 'del-1')).toBe(false),
    );
    await waitFor(() => expect(useToastStore.getState().toasts.some((t) => t.type === 'success')).toBe(true));
  });

  it('keeps the component if the confirmation is cancelled', () => {
    const definition = buildBlankDefinition('flex-row');
    useEditorStore.getState().addCustomComponentEntry({ id: 'del-2', name: 'Keep Me', icon: '⬚', definition });

    const { container } = renderSidebar();
    fireEvent.click(container.querySelector('[data-tab="custom"]')!);
    fireEvent.click(container.querySelector('[aria-label="Delete Keep Me"]')!);
    fireEvent.click(container.querySelector('[data-action="confirm-cancel"]')!);

    expect(useEditorStore.getState().customComponents.some((c) => c.id === 'del-2')).toBe(true);
  });

  it('toasts an error if the server delete fails', async () => {
    const definition = buildBlankDefinition('flex-row');
    useEditorStore.getState().addCustomComponentEntry({ id: 'del-3', name: 'Flaky', icon: '⬚', definition });
    stubFetch(false);

    const { container } = renderSidebar();
    fireEvent.click(container.querySelector('[data-tab="custom"]')!);
    fireEvent.click(container.querySelector('[aria-label="Delete Flaky"]')!);
    fireEvent.click(container.querySelector('[data-action="confirm-ok"]')!);

    await waitFor(() => expect(useToastStore.getState().toasts.some((t) => t.type === 'error')).toBe(true));
  });
});
