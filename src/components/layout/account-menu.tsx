'use client';
import Link from 'next/link';
import { LogOut, Settings } from 'lucide-react';
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuLabel, DropdownMenuSeparator, DropdownMenuTrigger } from '@/components/ui/dropdown-menu';
import { signOutAction } from '@/features/authentication/actions';

function initials(name: string): string {
  const parts = name.trim().split(/\s+/).filter(Boolean);
  return ((parts[0]?.[0] ?? '?') + (parts.length > 1 ? (parts.at(-1)?.[0] ?? '') : '')).toUpperCase();
}

export function AccountMenu({ name, email, workspace, side = 'bottom' }: { name: string; email: string; workspace: string; side?: 'bottom' | 'right' }) {
  return (
    <DropdownMenu>
      <DropdownMenuTrigger
        data-testid="account-menu"
        className="grid size-10 place-items-center rounded-full bg-primary text-sm font-extrabold text-primary-foreground outline-none ring-offset-2 ring-offset-background transition-transform active:scale-95 focus-visible:ring-2 focus-visible:ring-ring"
      >
        {initials(name)}
        <span className="sr-only"> account menu</span>
      </DropdownMenuTrigger>
      <DropdownMenuContent side={side} align={side === 'right' ? 'end' : 'end'}>
        <DropdownMenuLabel>
          <span className="block text-sm font-bold text-foreground">{name}</span>
          <span className="block font-medium">{email}</span>
          <span className="mt-0.5 block text-[11px] uppercase tracking-wider">{workspace}</span>
        </DropdownMenuLabel>
        <DropdownMenuSeparator />
        <DropdownMenuItem asChild>
          <Link href="/settings?tab=appearance">
            <Settings /> Preferences
          </Link>
        </DropdownMenuItem>
        <DropdownMenuItem onSelect={() => void signOutAction()} data-testid="sign-out">
          <LogOut /> Sign out
        </DropdownMenuItem>
      </DropdownMenuContent>
    </DropdownMenu>
  );
}
