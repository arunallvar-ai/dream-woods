import { beforeEach, describe, expect, it, vi } from 'vitest';
import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';

const requestLink = vi.fn();
const verifyCode = vi.fn();
const signIn = vi.fn();
vi.mock('@/features/authentication/actions', () => ({
  requestSignInLinkAction: (...a: unknown[]) => requestLink(...a),
  verifySignInCodeAction: (...a: unknown[]) => verifyCode(...a),
  signInAction: (...a: unknown[]) => signIn(...a),
}));

import { LoginForm } from '@/components/auth/login-form';

describe('LoginForm (email link by default)', () => {
  beforeEach(() => {
    requestLink.mockReset();
    verifyCode.mockReset();
    signIn.mockReset();
  });

  it('starts with the email-link form and no password field', () => {
    render(<LoginForm />);
    expect(screen.getByRole('button', { name: 'Email me a sign-in link' })).toBeInTheDocument();
    expect(screen.queryByLabelText('Password')).not.toBeInTheDocument();
  });

  it('can switch to the password form and back', async () => {
    render(<LoginForm />);
    await userEvent.click(screen.getByRole('button', { name: 'Use a password instead' }));
    expect(screen.getByLabelText('Password')).toBeInTheDocument();
    await userEvent.click(screen.getByRole('button', { name: 'Email me a sign-in link instead' }));
    expect(screen.queryByLabelText('Password')).not.toBeInTheDocument();
  });

  it('validates the email before sending anything', async () => {
    render(<LoginForm />);
    await userEvent.click(screen.getByRole('button', { name: 'Email me a sign-in link' }));
    expect(screen.getByLabelText('Email')).toHaveAttribute('aria-invalid', 'true');
    expect(screen.getByText('Enter your email')).toBeInTheDocument();
    expect(requestLink).not.toHaveBeenCalled();
  });

  it('sends the link, then shows a neutral confirmation and the code field', async () => {
    requestLink.mockResolvedValue({ ok: true });
    render(<LoginForm next="/reports" />);
    await userEvent.type(screen.getByLabelText('Email'), 'owner@example.com');
    await userEvent.click(screen.getByRole('button', { name: 'Email me a sign-in link' }));
    await waitFor(() => expect(requestLink).toHaveBeenCalledWith({ email: 'owner@example.com' }, '/reports'));
    const status = await screen.findByRole('status');
    expect(status).toHaveTextContent('If owner@example.com has an account');
    expect(screen.getByLabelText('Sign-in code')).toBeInTheDocument();
  });

  it('shows the server error when sending fails and stays on the email step', async () => {
    requestLink.mockResolvedValue({ ok: false, error: 'We could not send the email right now.' });
    render(<LoginForm />);
    await userEvent.type(screen.getByLabelText('Email'), 'owner@example.com');
    await userEvent.click(screen.getByRole('button', { name: 'Email me a sign-in link' }));
    expect(await screen.findByRole('alert')).toHaveTextContent('could not send the email');
    expect(screen.queryByLabelText('Sign-in code')).not.toBeInTheDocument();
  });

  it('verifies a code for the email that asked for it, and reports a wrong code', async () => {
    requestLink.mockResolvedValue({ ok: true });
    verifyCode.mockResolvedValue({ ok: false, error: 'That code is incorrect or has expired. Request a new one.' });
    render(<LoginForm />);
    await userEvent.type(screen.getByLabelText('Email'), 'owner@example.com');
    await userEvent.click(screen.getByRole('button', { name: 'Email me a sign-in link' }));
    await userEvent.type(await screen.findByLabelText('Sign-in code'), '000000');
    await userEvent.click(screen.getByRole('button', { name: 'Verify code' }));
    await waitFor(() => expect(verifyCode).toHaveBeenCalledWith({ email: 'owner@example.com', code: '000000' }, undefined));
    expect(await screen.findByRole('alert')).toHaveTextContent('incorrect or has expired');
  });

  it('rejects a non-numeric code without calling the server', async () => {
    requestLink.mockResolvedValue({ ok: true });
    render(<LoginForm />);
    await userEvent.type(screen.getByLabelText('Email'), 'owner@example.com');
    await userEvent.click(screen.getByRole('button', { name: 'Email me a sign-in link' }));
    await userEvent.type(await screen.findByLabelText('Sign-in code'), 'abc');
    await userEvent.click(screen.getByRole('button', { name: 'Verify code' }));
    expect(screen.getByLabelText('Sign-in code')).toHaveAttribute('aria-invalid', 'true');
    expect(verifyCode).not.toHaveBeenCalled();
  });

  it('"I already have a code" needs a valid email first and sends nothing', async () => {
    render(<LoginForm />);
    await userEvent.click(screen.getByRole('button', { name: 'I already have a code' }));
    expect(screen.queryByLabelText('Sign-in code')).not.toBeInTheDocument();
    await userEvent.type(screen.getByLabelText('Email'), 'owner@example.com');
    await userEvent.click(screen.getByRole('button', { name: 'I already have a code' }));
    expect(await screen.findByLabelText('Sign-in code')).toBeInTheDocument();
    expect(requestLink).not.toHaveBeenCalled();
    expect(screen.queryByRole('status')).not.toBeInTheDocument();
  });

  it('explains an invalid or expired emailed link', () => {
    render(<LoginForm linkError />);
    expect(screen.getByRole('alert')).toHaveTextContent('invalid or has expired');
  });
});
