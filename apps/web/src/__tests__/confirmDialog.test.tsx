/**
 * @file Tests for the reusable confirm flow: `useConfirm`'s promise resolves
 * true/false based on which dialog button the user clicks.
 */

import { describe, it, expect } from 'vitest';
import { render, fireEvent, waitFor } from '@testing-library/react';
import { useConfirm } from '../hooks/useConfirm.js';

/** Minimal harness: records what `confirm()` resolved to. */
function Harness({ onResolved }: { onResolved: (value: boolean) => void }) {
  const { confirm, dialog } = useConfirm();
  return (
    <div>
      <button
        data-action="ask"
        onClick={() => {
          void confirm({ title: 'Delete this?', message: 'Sure?' }).then(onResolved);
        }}
      >
        Ask
      </button>
      {dialog}
    </div>
  );
}

describe('useConfirm', () => {
  it('resolves true when the user confirms', async () => {
    let resolved: boolean | null = null;
    const { container } = render(<Harness onResolved={(v) => (resolved = v)} />);
    fireEvent.click(container.querySelector('[data-action="ask"]')!);
    expect(container.querySelector('[data-action="confirm-ok"]')).toBeInTheDocument();
    fireEvent.click(container.querySelector('[data-action="confirm-ok"]')!);
    await waitFor(() => expect(resolved).toBe(true));
  });

  it('resolves false when the user cancels, and closes the dialog', async () => {
    let resolved: boolean | null = null;
    const { container } = render(<Harness onResolved={(v) => (resolved = v)} />);
    fireEvent.click(container.querySelector('[data-action="ask"]')!);
    fireEvent.click(container.querySelector('[data-action="confirm-cancel"]')!);
    await waitFor(() => expect(resolved).toBe(false));
    expect(container.querySelector('[data-action="confirm-ok"]')).not.toBeInTheDocument();
  });
});
