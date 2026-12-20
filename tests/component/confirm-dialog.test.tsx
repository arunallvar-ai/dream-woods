import { describe, expect, it, vi } from 'vitest';
import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { ConfirmDialog } from '@/components/shared/confirm-dialog';

const setup = (onConfirm: () => Promise<{ ok: true } | { ok: false; error: string }>) => {
  const onOpenChange = vi.fn();
  render(<ConfirmDialog open onOpenChange={onOpenChange} title="Delete the thing?" description="This cannot be undone." confirmLabel="Delete" onConfirm={onConfirm as never} />);
  return { onOpenChange };
};

describe('ConfirmDialog (destructive actions need an explicit confirmation)', () => {
  it('announces itself as an alert dialog with its title and description', () => {
    setup(vi.fn());
    const d = screen.getByRole('alertdialog');
    expect(d).toHaveAccessibleName('Delete the thing?');
    expect(d).toHaveAccessibleDescription('This cannot be undone.');
  });

  it('Cancel never runs the action', async () => {
    const onConfirm = vi.fn();
    const { onOpenChange } = setup(onConfirm);
    await userEvent.click(screen.getByRole('button', { name: 'Cancel' }));
    expect(onConfirm).not.toHaveBeenCalled();
    expect(onOpenChange).toHaveBeenCalledWith(false);
  });

  it('Confirm runs the action once and closes on success', async () => {
    const onConfirm = vi.fn().mockResolvedValue({ ok: true });
    const { onOpenChange } = setup(onConfirm);
    await userEvent.click(screen.getByRole('button', { name: 'Delete' }));
    await waitFor(() => expect(onOpenChange).toHaveBeenCalledWith(false));
    expect(onConfirm).toHaveBeenCalledTimes(1);
  });

  it('stays open when the server refuses (e.g. the record is referenced elsewhere)', async () => {
    const onConfirm = vi.fn().mockResolvedValue({ ok: false, error: 'In use' });
    const { onOpenChange } = setup(onConfirm);
    await userEvent.click(screen.getByRole('button', { name: 'Delete' }));
    await waitFor(() => expect(onConfirm).toHaveBeenCalled());
    expect(onOpenChange).not.toHaveBeenCalledWith(false);
  });
});
