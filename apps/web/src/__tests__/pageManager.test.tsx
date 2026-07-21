/**
 * @file Tests for PageManager's delete-page confirmation.
 */

import { describe, it, expect, beforeEach } from 'vitest';
import { render, fireEvent, waitFor } from '@testing-library/react';
import { useEditorStore } from '../stores/editorStore.js';
import { PageManager } from '../components/PageManager.js';

const store = () => useEditorStore.getState();

describe('PageManager', () => {
  beforeEach(() => {
    // Reset to a known two-page state so delete is enabled.
    useEditorStore.setState({
      pages: [
        { id: 'home', name: 'Home', slug: 'index' },
        { id: 'about', name: 'About', slug: 'about' },
      ],
      currentPageId: 'about',
      pageDocs: {},
    });
  });

  it('does not delete the page until the confirm dialog is accepted', () => {
    const { container } = render(<PageManager />);
    fireEvent.click(container.querySelector('[data-action="delete-page"]')!);
    expect(store().pages).toHaveLength(2);
    expect(container.querySelector('[data-action="confirm-ok"]')).toBeInTheDocument();
  });

  it('deletes the page once confirmed', async () => {
    const { container } = render(<PageManager />);
    fireEvent.click(container.querySelector('[data-action="delete-page"]')!);
    fireEvent.click(container.querySelector('[data-action="confirm-ok"]')!);
    await waitFor(() => expect(store().pages).toHaveLength(1));
  });

  it('keeps the page if the confirmation is cancelled', () => {
    const { container } = render(<PageManager />);
    fireEvent.click(container.querySelector('[data-action="delete-page"]')!);
    fireEvent.click(container.querySelector('[data-action="confirm-cancel"]')!);
    expect(store().pages).toHaveLength(2);
  });
});
