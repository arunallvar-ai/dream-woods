'use client';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { cn } from '@/lib/utils/cn';
import { AccountMenu } from './account-menu';
import { LogoMark, Wordmark } from './logo';
import { NAV_ITEMS } from './nav-items';

const isActive = (pathname: string, href: string) => pathname === href || pathname.startsWith(`${href}/`);

export function AppShell({ children, user }: { children: React.ReactNode; user: { name: string; email: string; workspace: string } }) {
  const pathname = usePathname();
  return (
    <div className="min-h-dvh">
      {/* Desktop: compact sidebar with exactly three items */}
      <aside className="fixed inset-y-0 left-0 z-40 hidden w-24 flex-col items-center gap-6 border-r border-border bg-card/70 py-6 backdrop-blur md:flex">
        <Link href="/dashboard" aria-label="Dream Woods home" className="rounded-xl">
          <LogoMark className="size-11" />
        </Link>
        <nav aria-label="Primary" className="flex flex-1 flex-col items-center gap-2">
          {NAV_ITEMS.map(({ href, label, icon: Icon }) => {
            const active = isActive(pathname, href);
            return (
              <Link
                key={href}
                href={href}
                aria-current={active ? 'page' : undefined}
                className={cn(
                  'group flex w-[4.5rem] flex-col items-center gap-1 rounded-2xl px-2 py-2.5 text-[11px] font-bold transition-colors',
                  active ? 'bg-primary text-primary-foreground shadow-sm' : 'text-muted-foreground hover:bg-surface hover:text-foreground',
                )}
              >
                <Icon aria-hidden className="size-5" />
                {label}
              </Link>
            );
          })}
        </nav>
        <AccountMenu name={user.name} email={user.email} workspace={user.workspace} side="right" />
      </aside>

      {/* Mobile: compact header */}
      <header className="sticky top-0 z-30 flex h-14 items-center justify-between border-b border-border bg-background/85 px-4 backdrop-blur md:hidden">
        <Wordmark />
        <AccountMenu name={user.name} email={user.email} workspace={user.workspace} />
      </header>

      <main id="main" className="pb-28 md:pb-12 md:pl-24">
        <div className="mx-auto w-full max-w-6xl px-4 pt-5 md:px-8 md:pt-8">{children}</div>
      </main>

      {/* Mobile: fixed bottom navigation with exactly three items */}
      <nav aria-label="Primary" className="safe-bottom fixed inset-x-0 bottom-0 z-40 border-t border-border bg-card/90 backdrop-blur-xl md:hidden">
        <ul className="mx-auto grid max-w-md grid-cols-3 gap-1 px-3 pb-2 pt-1.5">
          {NAV_ITEMS.map(({ href, label, icon: Icon }) => {
            const active = isActive(pathname, href);
            return (
              <li key={href}>
                <Link
                  href={href}
                  aria-current={active ? 'page' : undefined}
                  className={cn(
                    'flex min-h-14 flex-col items-center justify-center gap-0.5 rounded-2xl text-[11px] font-bold transition-all active:scale-95',
                    active ? 'bg-primary text-primary-foreground' : 'text-muted-foreground',
                  )}
                >
                  <Icon aria-hidden className="size-5" />
                  {label}
                </Link>
              </li>
            );
          })}
        </ul>
      </nav>
    </div>
  );
}
