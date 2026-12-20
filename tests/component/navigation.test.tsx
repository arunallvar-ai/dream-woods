import { describe, expect, it, vi } from 'vitest';
import { render, screen, within } from '@testing-library/react';

vi.mock('@/features/authentication/actions', () => ({ signOutAction: vi.fn() }));
vi.mock('@/features/settings/actions', () => ({ saveThemeAction: vi.fn() }));
vi.mock('next/link', () => ({ default: ({ href, children, ...p }: React.ComponentProps<'a'> & { href: string }) => <a href={href} {...p}>{children}</a> }));

import { NAV_ITEMS } from '@/components/layout/nav-items';
import { AppShell } from '@/components/layout/app-shell';

describe('primary navigation', () => {
  it('defines exactly three sections: Dashboard, Reports, Settings', () => {
    expect(NAV_ITEMS.map((n) => n.label)).toEqual(['Dashboard', 'Reports', 'Settings']);
    expect(NAV_ITEMS.map((n) => n.href)).toEqual(['/dashboard', '/reports', '/settings']);
  });

  it('renders the three links in both the desktop rail and the mobile bottom bar, marking the current section', () => {
    render(<AppShell user={{ name: 'Demo Owner', email: 'd@x.test', workspace: 'W' }}>content</AppShell>);
    const navs = screen.getAllByRole('navigation', { name: 'Primary' });
    expect(navs).toHaveLength(2);
    for (const nav of navs) {
      const links = within(nav).getAllByRole('link');
      expect(links.map((l) => l.textContent)).toEqual(['Dashboard', 'Reports', 'Settings']);
      expect(within(nav).getByRole('link', { name: 'Dashboard' })).toHaveAttribute('aria-current', 'page');
    }
  });

  it('has a skip link target and a main landmark', () => {
    render(<AppShell user={{ name: 'A B', email: 'a@x.test', workspace: 'W' }}>content</AppShell>);
    expect(screen.getByRole('main')).toHaveAttribute('id', 'main');
  });
});
