'use client';
import * as React from 'react';
import { usePathname, useRouter, useSearchParams } from 'next/navigation';
import { Search, X } from 'lucide-react';
import { Input } from '@/components/ui/input';

/** URL-driven search box (debounced). Keeps filters shareable and the server doing the querying. */
export function SearchField({ placeholder, param = 'q', label = 'Search', className }: { placeholder: string; param?: string; label?: string; className?: string }) {
  const router = useRouter();
  const pathname = usePathname();
  const sp = useSearchParams();
  const current = sp.get(param) ?? '';
  const [value, setValue] = React.useState(current);
  const lastPushed = React.useRef(current);

  React.useEffect(() => {
    if (current !== lastPushed.current) {
      lastPushed.current = current;
      setValue(current);
    }
  }, [current]);

  React.useEffect(() => {
    if (value === lastPushed.current) return;
    const id = setTimeout(() => {
      const next = new URLSearchParams(sp.toString());
      if (value.trim()) next.set(param, value.trim());
      else next.delete(param);
      next.delete('page');
      lastPushed.current = value.trim();
      router.replace(`${pathname}${next.size ? `?${next}` : ''}`, { scroll: false });
    }, 300);
    return () => clearTimeout(id);
  }, [value, param, pathname, router, sp]);

  return (
    <div className={className}>
      <div className="relative">
        <Search aria-hidden className="pointer-events-none absolute left-3.5 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" />
        <Input type="search" aria-label={label} placeholder={placeholder} value={value} onChange={(e) => setValue(e.target.value)} className="pl-10 pr-10" />
        {value && (
          <button type="button" aria-label="Clear search" onClick={() => setValue('')} className="absolute right-2 top-1/2 grid size-8 -translate-y-1/2 place-items-center rounded-full text-muted-foreground hover:bg-surface">
            <X className="size-4" />
          </button>
        )}
      </div>
    </div>
  );
}
