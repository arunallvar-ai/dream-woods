import { beforeEach, describe, expect, it, vi } from 'vitest';
import { screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';

const createAdditionalWorkAction = vi.fn();
vi.mock('@/features/projects/actions', () => ({
  createAdditionalWorkAction: (pid: string, v: unknown) => createAdditionalWorkAction(pid, v),
  updateAdditionalWorkAction: vi.fn(),
  deleteAdditionalWorkAction: vi.fn(),
}));

import { AdditionalWorkForm } from '@/components/projects/additional-work-form';
import { GST_RATES, renderInDialog } from './helpers';

const PID = '00000000-0000-4000-8000-000000000011';

describe('AdditionalWorkForm (each entry has its own independent GST)', () => {
  beforeEach(() => {
    createAdditionalWorkAction.mockReset();
  });
  const setup = (gstAllowed = true) => renderInDialog(<AdditionalWorkForm projectId={PID} gstRates={GST_RATES} gstAllowed={gstAllowed} onDone={vi.fn()} />);

  it('requires a description and a positive amount', async () => {
    setup();
    await userEvent.click(screen.getByRole('button', { name: 'Add work' }));
    await waitFor(() => expect(screen.getByLabelText(/^Work description/)).toHaveAttribute('aria-invalid', 'true'));
    expect(screen.getByLabelText(/^Base amount/)).toHaveAttribute('aria-invalid', 'true');
    expect(createAdditionalWorkAction).not.toHaveBeenCalled();
  });

  it('submits without GST by default', async () => {
    createAdditionalWorkAction.mockResolvedValue({ ok: true, data: { id: 'a' } });
    setup();
    await userEvent.type(screen.getByLabelText(/^Work description/), 'Pooja unit');
    await userEvent.type(screen.getByLabelText(/^Base amount/), '25000');
    await userEvent.click(screen.getByRole('button', { name: 'Add work' }));
    await waitFor(() => expect(createAdditionalWorkAction).toHaveBeenCalled());
    expect(createAdditionalWorkAction.mock.calls[0]![0]).toBe(PID);
    expect(createAdditionalWorkAction.mock.calls[0]![1]).toMatchObject({ description: 'Pooja unit', amount: '25000', gstEnabled: false });
  });

  it('with GST on, previews and submits the chosen rate', async () => {
    createAdditionalWorkAction.mockResolvedValue({ ok: true, data: { id: 'a' } });
    setup();
    await userEvent.type(screen.getByLabelText(/^Work description/), 'False ceiling');
    await userEvent.type(screen.getByLabelText(/^Base amount/), '100000');
    await userEvent.click(screen.getByRole('switch', { name: 'Add GST' }));
    expect(screen.getByText('₹1,18,000')).toBeInTheDocument();
    await userEvent.selectOptions(screen.getByLabelText('GST percentage'), '12%');
    expect(screen.getByText('₹1,12,000')).toBeInTheDocument();
    await userEvent.click(screen.getByRole('button', { name: 'Add work' }));
    await waitFor(() => expect(createAdditionalWorkAction).toHaveBeenCalled());
    expect(createAdditionalWorkAction.mock.calls[0]![1]).toMatchObject({ gstEnabled: true, gstRateBps: 1200 });
  });

  it('blocks turning GST on when it is disabled for additional work in Settings', () => {
    setup(false);
    expect(screen.getByRole('switch', { name: 'Add GST' })).toBeDisabled();
  });
});
