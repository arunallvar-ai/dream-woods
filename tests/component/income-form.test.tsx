import { beforeEach, describe, expect, it, vi } from 'vitest';
import { screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';

const createIncomeAction = vi.fn();
vi.mock('@/features/income/actions', () => ({ createIncomeAction: (v: unknown) => createIncomeAction(v), updateIncomeAction: vi.fn(), voidTransactionAction: vi.fn() }));

import { IncomeForm } from '@/components/finance/income-form';
import { CLIENTS, PROJECTS, renderInDialog } from './helpers';

const setup = (defaults?: { clientId?: string; projectId?: string }) => {
  const onDone = vi.fn();
  renderInDialog(<IncomeForm clients={CLIENTS} projects={PROJECTS} defaults={defaults} onDone={onDone} />);
  return { onDone };
};

describe('IncomeForm', () => {
  beforeEach(() => {
    createIncomeAction.mockReset();
  });

  it('project list depends on the chosen client', async () => {
    setup();
    const project = screen.getByLabelText(/^Project/);
    expect(project).toBeDisabled();
    await userEvent.selectOptions(screen.getByLabelText(/^Client/), 'Anil Menon');
    const names = Array.from((screen.getByLabelText(/^Project/) as HTMLSelectElement).options).map((o) => o.textContent);
    expect(names).toContain('3BHK Interiors');
    expect(names).toContain('Office fit-out');
    expect(names).not.toContain('Villa');
  });

  it('shows required-field errors and does NOT call the server when invalid', async () => {
    setup();
    await userEvent.click(screen.getByRole('button', { name: 'Record income' }));
    await waitFor(() => expect(screen.getByLabelText(/^Client/)).toHaveAttribute('aria-invalid', 'true'));
    expect(screen.getAllByRole('alert').map((a) => a.textContent).join(' ')).toMatch(/select a client/i);
    expect(createIncomeAction).not.toHaveBeenCalled();
  });

  it('rejects zero, negative and non-numeric amounts', async () => {
    setup({ clientId: '00000000-0000-4000-8000-000000000001', projectId: '00000000-0000-4000-8000-000000000011' });
    for (const bad of ['0', '-5', 'abc', '1,2,3x']) {
      const amount = screen.getByLabelText(/^Amount/);
      await userEvent.clear(amount);
      await userEvent.type(amount, bad);
      await userEvent.click(screen.getByRole('button', { name: 'Record income' }));
      await waitFor(() => expect(screen.getByLabelText(/^Amount/)).toHaveAttribute('aria-invalid', 'true'));
    }
    expect(createIncomeAction).not.toHaveBeenCalled();
  });

  it('echoes the amount in Indian grouping as you type', async () => {
    setup({ clientId: '00000000-0000-4000-8000-000000000001', projectId: '00000000-0000-4000-8000-000000000011' });
    await userEvent.type(screen.getByLabelText(/^Amount/), '1250000');
    expect(screen.getByText('= ₹12,50,000')).toBeInTheDocument();
  });

  it('submits the raw values to the server action and closes only on success', async () => {
    createIncomeAction.mockResolvedValue({ ok: true, message: 'Payment recorded', data: { id: 'x' } });
    const { onDone } = setup({ clientId: '00000000-0000-4000-8000-000000000001', projectId: '00000000-0000-4000-8000-000000000011' });
    await userEvent.type(screen.getByLabelText(/^Amount/), '500000');
    await userEvent.type(screen.getByLabelText(/Comment/), 'Advance');
    await userEvent.click(screen.getByRole('button', { name: 'Record income' }));
    await waitFor(() => expect(createIncomeAction).toHaveBeenCalledTimes(1));
    expect(createIncomeAction.mock.calls[0]![0]).toMatchObject({ clientId: '00000000-0000-4000-8000-000000000001', projectId: '00000000-0000-4000-8000-000000000011', amount: '500000', note: 'Advance' });
    await waitFor(() => expect(onDone).toHaveBeenCalled());
  });

  it('keeps the dialog open and shows the server error when saving fails', async () => {
    createIncomeAction.mockResolvedValue({ ok: false, error: 'The project could not be found.' });
    const { onDone } = setup({ clientId: '00000000-0000-4000-8000-000000000001', projectId: '00000000-0000-4000-8000-000000000011' });
    await userEvent.type(screen.getByLabelText(/^Amount/), '1000');
    await userEvent.click(screen.getByRole('button', { name: 'Record income' }));
    expect(await screen.findByText('The project could not be found.')).toBeInTheDocument();
    expect(onDone).not.toHaveBeenCalled();
  });

  it('survives a network failure without pretending success', async () => {
    createIncomeAction.mockRejectedValue(new Error('network'));
    const { onDone } = setup({ clientId: '00000000-0000-4000-8000-000000000001', projectId: '00000000-0000-4000-8000-000000000011' });
    await userEvent.type(screen.getByLabelText(/^Amount/), '1000');
    await userEvent.click(screen.getByRole('button', { name: 'Record income' }));
    expect(await screen.findByText(/nothing was saved/i)).toBeInTheDocument();
    expect(onDone).not.toHaveBeenCalled();
  });

  it('prevents double submission while the request is in flight', async () => {
    let resolve!: (v: unknown) => void;
    createIncomeAction.mockReturnValue(new Promise((r) => (resolve = r)));
    setup({ clientId: '00000000-0000-4000-8000-000000000001', projectId: '00000000-0000-4000-8000-000000000011' });
    await userEvent.type(screen.getByLabelText(/^Amount/), '1000');
    const btn = screen.getByRole('button', { name: 'Record income' });
    await userEvent.click(btn);
    await userEvent.click(btn);
    await userEvent.keyboard('{Enter}');
    expect(createIncomeAction).toHaveBeenCalledTimes(1);
    resolve({ ok: true, data: { id: 'x' } });
  });
});
