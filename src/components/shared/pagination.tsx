import Link from 'next/link';
import { ChevronLeft, ChevronRight } from 'lucide-react';
import { cn } from '@/lib/utils/cn';

export function Pagination({ page, pageSize, total, searchParams = {}, pathname, param = 'page' }: { page: number; pageSize: number; total: number; searchParams?: Record<string, string | undefined>; pathname: string; param?: string }) {
  const pages = Math.max(1, Math.ceil(total / pageSize));
  if (pages <= 1) return null;
  const href = (p: number) => {
    const q = new URLSearchParams();
    for (const [k, v] of Object.entries(searchParams)) if (v && k !== param) q.set(k, v);
    if (p > 1) q.set(param, String(p));
    return `${pathname}${q.size ? `?${q}` : ''}`;
  };
  const linkClass = 'inline-flex h-10 items-center gap-1 rounded-xl border border-border bg-card px-3 text-sm font-semibold transition-colors hover:bg-surface';
  const from = (page - 1) * pageSize + 1;
  const to = Math.min(total, page * pageSize);
  return (
    <nav aria-label="Pagination" className="mt-4 flex items-center justify-between gap-3">
      <p className="text-xs text-muted-foreground" data-testid="pagination-summary">
        {from}–{to} of {total}
      </p>
      <div className="flex gap-2">
        {page > 1 ? (
          <Link href={href(page - 1)} className={linkClass} rel="prev">
            <ChevronLeft className="size-4" aria-hidden /> Previous
          </Link>
        ) : (
          <span aria-disabled className={cn(linkClass, 'pointer-events-none opacity-40')}>
            <ChevronLeft className="size-4" aria-hidden /> Previous
          </span>
        )}
        {page < pages ? (
          <Link href={href(page + 1)} className={linkClass} rel="next">
            Next <ChevronRight className="size-4" aria-hidden />
          </Link>
        ) : (
          <span aria-disabled className={cn(linkClass, 'pointer-events-none opacity-40')}>
            Next <ChevronRight className="size-4" aria-hidden />
          </span>
        )}
      </div>
    </nav>
  );
}

export function parsePage(v: string | string[] | undefined): number {
  const n = Number(Array.isArray(v) ? v[0] : v);
  return Number.isInteger(n) && n > 0 ? n : 1;
}
