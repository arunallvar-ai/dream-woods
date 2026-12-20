'use client';
import * as React from 'react';
import { cn } from '@/lib/utils/cn';

interface ProgressBarProps {
  /** Percentage 0..∞ — values above 100 are drawn full and flagged, never silently capped in the label. */
  value: number | null;
  tone?: 'income' | 'expense' | 'pending' | 'primary';
  label: string;
  className?: string;
  size?: 'sm' | 'md';
}

const toneClass = { income: 'bg-income', expense: 'bg-expense', pending: 'bg-pending', primary: 'bg-primary' } as const;

/** Animated progress bar. The animation is a CSS width transition (disabled by prefers-reduced-motion). */
export function ProgressBar({ value, tone = 'income', label, className, size = 'md' }: ProgressBarProps) {
  const [shown, setShown] = React.useState(0);
  const target = value === null ? 0 : Math.max(0, Math.min(100, value));
  React.useEffect(() => {
    const id = requestAnimationFrame(() => setShown(target));
    return () => cancelAnimationFrame(id);
  }, [target]);
  const over = value !== null && value > 100;
  return (
    <div
      role="progressbar"
      aria-label={label}
      aria-valuemin={0}
      aria-valuemax={100}
      aria-valuenow={value === null ? undefined : Math.round(value)}
      aria-valuetext={value === null ? 'Not available' : `${value}%`}
      className={cn('w-full overflow-hidden rounded-full bg-surface', size === 'sm' ? 'h-1.5' : 'h-2.5', className)}
    >
      <div
        className={cn('h-full rounded-full transition-[width] duration-700 ease-out', toneClass[tone], over && 'bg-[repeating-linear-gradient(45deg,var(--color-income)_0_8px,color-mix(in_srgb,var(--color-income)_70%,white)_8px_16px)]')}
        style={{ width: `${shown}%` }}
      />
    </div>
  );
}
