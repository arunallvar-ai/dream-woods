import { BarChart3, LayoutDashboard, Settings, type LucideIcon } from 'lucide-react';

/** Exactly three primary navigation sections — nothing else may be added here. */
export const NAV_ITEMS: ReadonlyArray<{ href: string; label: string; icon: LucideIcon }> = [
  { href: '/dashboard', label: 'Dashboard', icon: LayoutDashboard },
  { href: '/reports', label: 'Reports', icon: BarChart3 },
  { href: '/settings', label: 'Settings', icon: Settings },
];
