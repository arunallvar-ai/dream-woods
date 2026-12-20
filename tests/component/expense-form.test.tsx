import { beforeEach, describe, expect, it, vi } from 'vitest';
import { screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';

const createExpenseAction = vi.fn();
vi.mock('@/features/expenses/actions', () => ({ createExpenseAction: (v: unknown) => createExpenseAction(v), updateExpenseAction: vi.fn() }));

import { ExpenseForm } from '@/components/finance/expense-form';
import { PROJECTS, VENDORS, renderInDialog } from './helpers';

describe('ExpenseForm', () => {
  beforeEach(() => {
    createExpenseAction.mockReset();
  });
  const setup = () => renderInDialog(<ExpenseForm vendors={VENDORS} projects={PROJECTS} defaultProjectId="00000000-0000-4000-8000-000000000011" onDone={vi.fn()} />);

  it('defaults to the vendor directory and lets the user switch to a one-off payee', async () => {
    setup();
    expect(screen.getByLabelText(/^Vendor/)).toBeInTheDocument();
    expect(screen.queryByLabelText(/^Payee name/)).not.toBeInTheDocument();
    await userEvent.click(screen.getByRole('radio', { name: 'Someone else' }));
    expect(screen.getByLabelText(/^Payee name/)).toBeInTheDocument();
    expect(screen.queryByLabelText(/^Vendor/)).not.toBeInTheDocument();
  });

  it('requires a payee and a purpose', async () => {
    setup();
    await userEvent.type(screen.getByLabelText(/^Amount/), '2000');
    await userEvent.click(screen.getByRole('button', { name: 'Record expense' }));
    await waitFor(() => expect(screen.getByLabelText(/^Vendor/)).toHaveAttribute('aria-invalid', 'true'));
    expect(screen.getByLabelText(/^Purpose/)).toHaveAttribute('aria-invalid', 'true');
    expect(createExpenseAction).not.toHaveBeenCalled();
  });

  it('submits a manual payee expense', async () => {
    createExpenseAction.mockResolvedValue({ ok: true, data: { id: 'e1' } });
    setup();
    await userEvent.click(screen.getByRole('radio', { name: 'Someone else' }));
    await userEvent.type(screen.getByLabelText(/^Payee name/), 'Local carpenter');
    await userEvent.type(screen.getByLabelText(/^Amount/), '200000');
    await userEvent.type(screen.getByLabelText(/^Purpose/), 'Advance');
    await userEvent.click(screen.getByRole('button', { name: 'Record expense' }));
    await waitFor(() => expect(createExpenseAction).toHaveBeenCalledTimes(1));
    expect(createExpenseAction.mock.calls[0]![0]).toMatchObject({ payeeMode: 'manual', payeeName: 'Local carpenter', projectId: '00000000-0000-4000-8000-000000000011', amount: '200000', purpose: 'Advance' });
  });

  it('submits a vendor expense', async () => {
    createExpenseAction.mockResolvedValue({ ok: true, data: { id: 'e2' } });
    setup();
    await userEvent.selectOptions(screen.getByLabelText(/^Vendor/), '00000000-0000-4000-8000-000000000021');
    await userEvent.type(screen.getByLabelText(/^Amount/), '1500.50');
    await userEvent.type(screen.getByLabelText(/^Purpose/), 'Wiring');
    await userEvent.click(screen.getByRole('button', { name: 'Record expense' }));
    await waitFor(() => expect(createExpenseAction).toHaveBeenCalled());
    expect(createExpenseAction.mock.calls[0]![0]).toMatchObject({ payeeMode: 'vendor', vendorId: '00000000-0000-4000-8000-000000000021', amount: '1500.50' });
  });
});
