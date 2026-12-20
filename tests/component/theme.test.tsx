import { beforeEach, describe, expect, it, vi } from 'vitest';
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';

const saveThemeAction = vi.fn().mockResolvedValue({ ok: true });
vi.mock('@/features/settings/actions', () => ({
  saveThemeAction: (v: unknown) => saveThemeAction(v),
  updateWorkspaceSettingsAction: vi.fn(),
}));

import { ThemeProvider } from '@/components/layout/theme-provider';
import { AppearanceSettings } from '@/components/settings/appearance-settings';

describe('theme selector', () => {
  beforeEach(() => {
    localStorage.clear();
    document.documentElement.className = '';
    saveThemeAction.mockClear();
  });

  it('offers Light, Dark and System default', () => {
    render(<ThemeProvider><AppearanceSettings /></ThemeProvider>);
    expect(screen.getAllByRole('radio').map((r) => r.textContent)).toEqual([expect.stringMatching(/Light/), expect.stringMatching(/Dark/), expect.stringMatching(/System default/)]);
  });

  it('choosing Dark applies the dark class, persists locally and saves to the account', async () => {
    render(<ThemeProvider><AppearanceSettings /></ThemeProvider>);
    await userEvent.click(screen.getByTestId('theme-dark'));
    expect(document.documentElement).toHaveClass('dark');
    expect(localStorage.getItem('dw-theme')).toBe('dark');
    expect(saveThemeAction).toHaveBeenCalledWith({ theme: 'dark' });
    expect(screen.getByTestId('theme-dark')).toHaveAttribute('aria-checked', 'true');
    await userEvent.click(screen.getByTestId('theme-light'));
    expect(document.documentElement).not.toHaveClass('dark');
  });

  it('restores the stored choice on load', async () => {
    localStorage.setItem('dw-theme', 'dark');
    render(<ThemeProvider><AppearanceSettings /></ThemeProvider>);
    await vi.waitFor(() => expect(document.documentElement).toHaveClass('dark'));
    expect(screen.getByTestId('theme-dark')).toHaveAttribute('aria-checked', 'true');
  });
});
