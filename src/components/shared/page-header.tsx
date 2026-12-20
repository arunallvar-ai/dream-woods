import Link from 'next/link';
import { ChevronLeft, ChevronRight } from 'lucide-react';
import { cn } from '@/lib/utils/cn';

export interface Crumb {
  label: string;
  href?: string;
}

export function Breadcrumbs({ items, className }: { items: Crumb[]; className?: string }) {
  return (
    <nav aria-label="Breadcrumb" className={cn('flex min-w-0 items-center gap-1 text-[13px] text-muted-foreground', className)}>
      <ol className="flex min-w-0 items-center gap-1">
        {items.map((c, i) => (
          <li key={`${c.label}-${i}`} className="flex min-w-0 items-center gap-1">
            {i > 0 && <ChevronRight aria-hidden className="size-3.5 shrink-0" />}
            {c.href && i < items.length - 1 ? (
              <Link href={c.href} className="truncate rounded px-0.5 font-medium hover:text-foreground">
                {c.label}
              </Link>
            ) : (
              <span aria-current={i === items.length - 1 ? 'page' : undefined} className="truncate font-semibold text-foreground">
                {c.label}
              </span>
            )}
          </li>
        ))}
      </ol>
    </nav>
  );
}

export function PageHeader({
  title,
  subtitle,
  back,
  crumbs,
  actions,
  className,
}: {
  title: React.ReactNode;
  subtitle?: React.ReactNode;
  back?: { href: string; label: string };
  crumbs?: Crumb[];
  actions?: React.ReactNode;
  className?: string;
}) {
  return (
    <header className={cn('mb-5 flex flex-col gap-3', className)}>
      {back && (
        <Link href={back.href} className="-ml-1 inline-flex w-fit items-center gap-1 rounded-lg py-1 pr-2 text-sm font-semibold text-muted-foreground transition-colors hover:text-foreground md:hidden">
          <ChevronLeft aria-hidden className="size-4" />
          {back.label}
        </Link>
      )}
      {crumbs && <Breadcrumbs items={crumbs} className="hidden md:flex" />}
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="min-w-0">
          <h1 className="text-balance text-2xl font-extrabold tracking-tight md:text-[1.75rem]">{title}</h1>
          {subtitle && <p className="mt-1 text-sm text-muted-foreground">{subtitle}</p>}
        </div>
        {actions && <div className="flex flex-wrap items-center gap-2">{actions}</div>}
      </div>
    </header>
  );
}
