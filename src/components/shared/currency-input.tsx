'use client';
import * as React from 'react';
import { Input } from '@/components/ui/input';
import { formatINR } from '@/lib/formatters/currency';
import { parseRupeesToPaise } from '@/lib/financial/money';
import { cn } from '@/lib/utils/cn';

/** ₹-prefixed numeric input. The decimal keyboard opens on phones; the value stays a plain string. */
export const CurrencyInput = React.forwardRef<HTMLInputElement, React.ComponentProps<'input'>>(function CurrencyInput({ className, ...props }, ref) {
  return (
    <div className="relative">
      <span aria-hidden className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 text-base font-semibold text-muted-foreground md:text-sm">
        ₹
      </span>
      <Input
        ref={ref}
        type="text"
        inputMode="decimal"
        autoComplete="off"
        enterKeyHint="done"
        placeholder="0"
        className={cn('amount pl-8 font-semibold', className)}
        {...props}
      />
    </div>
  );
});

/** Live "= ₹5,00,000" echo that makes mistyped zeros obvious. Announced politely to screen readers. */
export function AmountEcho({ value }: { value: string | undefined }) {
  const paise = value ? parseRupeesToPaise(value) : null;
  return (
    <p aria-live="polite" className="min-h-4 text-xs font-medium text-muted-foreground">
      {paise !== null && paise > 0 ? `= ${formatINR(paise)}` : ''}
    </p>
  );
}
