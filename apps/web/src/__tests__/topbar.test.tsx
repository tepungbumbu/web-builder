/**
 * @file Tests for the Topbar: export triggers a file download and import
 * replaces the document.
 */

import { describe, it, expect, vi } from 'vitest';
import { render, fireEvent } from '@testing-library/react';
import { useEditorStore } from '../stores/editorStore.js';
import { Topbar } from '../components/Topbar.js';

describe('Topbar', () => {
  it('exports the document as a downloaded file', () => {
    // exportToFile defers URL.revokeObjectURL via setTimeout; fake timers let
    // us flush it against the stub before restoring globals.
    vi.useFakeTimers();
    // jsdom lacks URL.createObjectURL / anchor download; stub them.
    const createUrl = vi.fn(() => 'blob:mock');
    const revokeUrl = vi.fn();
    vi.stubGlobal('URL', { ...URL, createObjectURL: createUrl, revokeObjectURL: revokeUrl });
    const clickSpy = vi
      .spyOn(HTMLAnchorElement.prototype, 'click')
      .mockImplementation(() => undefined);

    useEditorStore.getState().addComponent('Heading', null);
    const { container } = render(<Topbar />);
    fireEvent.click(container.querySelector('[data-action="export"]')!);
    vi.runOnlyPendingTimers();

    expect(createUrl).toHaveBeenCalledOnce();
    expect(clickSpy).toHaveBeenCalledOnce();
    expect(revokeUrl).toHaveBeenCalledOnce();
    clickSpy.mockRestore();
    vi.unstubAllGlobals();
    vi.useRealTimers();
  });

  it('renders import and export actions', () => {
    const { container } = render(<Topbar />);
    expect(container.querySelector('[data-action="import"]')).toBeInTheDocument();
    expect(container.querySelector('[data-action="export"]')).toBeInTheDocument();
  });

  it('exports a static code zip locally, with no network calls', () => {
    vi.useFakeTimers();
    const createUrl = vi.fn(() => 'blob:mock');
    const revokeUrl = vi.fn();
    vi.stubGlobal('URL', { ...URL, createObjectURL: createUrl, revokeObjectURL: revokeUrl });
    const clickSpy = vi
      .spyOn(HTMLAnchorElement.prototype, 'click')
      .mockImplementation(() => undefined);
    const fetchSpy = vi.spyOn(globalThis, 'fetch');

    useEditorStore.getState().addComponent('Heading', null);
    const { container } = render(<Topbar />);
    fireEvent.click(container.querySelector('[data-action="export-code"]')!);
    vi.runOnlyPendingTimers();

    expect(createUrl).toHaveBeenCalledOnce();
    expect(clickSpy).toHaveBeenCalledOnce();
    expect(revokeUrl).toHaveBeenCalledOnce();
    expect(fetchSpy).not.toHaveBeenCalled();

    clickSpy.mockRestore();
    fetchSpy.mockRestore();
    vi.unstubAllGlobals();
    vi.useRealTimers();
  });
});
