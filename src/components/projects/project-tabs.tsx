'use client';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { cn } from '@/lib/utils/cn';

export function ProjectTabs({ projectId }: { projectId: string }) {
  const pathname = usePathname();
  const base = `/dashboard/projects/${projectId}`;
  const tabs = [
    { href: base, label: 'Overview', short: 'Overview' },
    { href: `${base}/values`, label: 'Values & Additional Work', short: 'Values' },
    { href: `${base}/income`, label: 'Income', short: 'Income' },
    { href: `${base}/expenses`, label: 'Expenses', short: 'Expenses' },
  ];
  return (
    <nav aria-label="Project sections" className="-mx-4 mb-6 overflow-x-auto px-4 md:mx-0 md:px-0">
      <ul className="flex w-max min-w-full gap-1 rounded-2xl bg-surface p-1 md:w-fit">
        {tabs.map((t) => {
          const active = pathname === t.href;
          return (
            <li key={t.href} className="flex-1">
              <Link
                href={t.href}
                aria-current={active ? 'page' : undefined}
                className={cn(
                  'block whitespace-nowrap rounded-xl px-4 py-2 text-center text-sm font-bold transition-all active:scale-[0.97]',
                  active ? 'bg-card text-foreground shadow-sm' : 'text-muted-foreground hover:text-foreground',
                )}
              >
                <span className="md:hidden">{t.short}</span>
                <span className="hidden md:inline">{t.label}</span>
              </Link>
            </li>
          );
        })}
      </ul>
    </nav>
  );
}
