import { beforeEach, describe, expect, it, vi } from 'vitest';
import { render, screen, waitFor } from '@testing-library/react';
import { renderInDialog } from './helpers';
import userEvent from '@testing-library/user-event';

const createClientAction = vi.fn();
vi.mock('@/features/clients/actions', () => ({ createClientAction: (v: unknown) => createClientAction(v), updateClientAction: vi.fn() }));

import { ClientForm } from '@/components/clients/client-form';

describe('ClientForm', () => {
  beforeEach(() => {
    createClientAction.mockReset();
  });

  it('requires name and contact when the workspace requires a contact', async () => {
    render(<ClientForm requireContact />);
    await userEvent.click(screen.getByRole('button', { name: 'Add client' }));
    expect(screen.getByLabelText(/^Client name/)).toHaveAttribute('aria-invalid', 'true');
    expect(screen.getByLabelText(/^Contact number/)).toHaveAttribute('aria-invalid', 'true');
    expect(createClientAction).not.toHaveBeenCalled();
  });

  it('allows a missing contact when the Settings preference is off', async () => {
    createClientAction.mockResolvedValue({ ok: true, data: { id: 'c9' } });
    renderInDialog(<ClientForm requireContact={false} inDialog onDone={vi.fn()} />);
    await userEvent.type(screen.getByLabelText(/^Client name/), 'No Phone Client');
    await userEvent.click(screen.getByRole('button', { name: 'Add client' }));
    await waitFor(() => expect(createClientAction).toHaveBeenCalledTimes(1));
  });

  it('rejects a link that is not a Google Maps URL, accepts real ones and stores them verbatim', async () => {
    createClientAction.mockResolvedValue({ ok: true, data: { id: 'c9' } });
    renderInDialog(<ClientForm requireContact inDialog onDone={vi.fn()} />);
    await userEvent.type(screen.getByLabelText(/^Client name/), 'Maps Client');
    await userEvent.type(screen.getByLabelText(/^Contact number/), '+91 98470 12345');
    const maps = screen.getByLabelText(/^Google Maps link/);
    await userEvent.type(maps, 'https://example.com/place');
    await userEvent.click(screen.getByRole('button', { name: 'Add client' }));
    await waitFor(() => expect(maps).toHaveAttribute('aria-invalid', 'true'));
    expect(createClientAction).not.toHaveBeenCalled();

    const url = 'https://maps.app.goo.gl/AbCdEf12345?g_st=ic';
    await userEvent.clear(maps);
    await userEvent.type(maps, url);
    await userEvent.click(screen.getByRole('button', { name: 'Add client' }));
    await waitFor(() => expect(createClientAction).toHaveBeenCalledTimes(1));
    expect(createClientAction.mock.calls[0]![0]).toMatchObject({ mapsUrl: url });
  });

  it('keeps the manual location independent of the maps link', async () => {
    createClientAction.mockResolvedValue({ ok: true, data: { id: 'c9' } });
    renderInDialog(<ClientForm requireContact inDialog onDone={vi.fn()} />);
    await userEvent.type(screen.getByLabelText(/^Client name/), 'Loc Client');
    await userEvent.type(screen.getByLabelText(/^Contact number/), '9847012345');
    await userEvent.type(screen.getByLabelText(/^Location/), 'Kochi');
    await userEvent.click(screen.getByRole('button', { name: 'Add client' }));
    await waitFor(() => expect(createClientAction).toHaveBeenCalled());
    const sent = createClientAction.mock.calls[0]![0] as { mapsUrl: string; manualLocation: string };
    expect(sent.manualLocation).toBe('Kochi');
    expect(sent.mapsUrl).toBe('');
  });

  it('shows the server error for a duplicate/conflict and stays on the form', async () => {
    createClientAction.mockResolvedValue({ ok: false, error: 'Someone else changed this client.' });
    renderInDialog(<ClientForm requireContact inDialog onDone={vi.fn()} />);
    await userEvent.type(screen.getByLabelText(/^Client name/), 'X');
    await userEvent.type(screen.getByLabelText(/^Contact number/), '9847012345');
    await userEvent.click(screen.getByRole('button', { name: 'Add client' }));
    expect(await screen.findByText('Someone else changed this client.')).toBeInTheDocument();
  });
});
