'use client';
import * as React from 'react';
import { animate, useReducedMotion } from 'motion/react';
import { formatINR } from '@/lib/formatters/currency';
import { cn } from '@/lib/utils/cn';

/**
 * Money rendered with a short count-up. The DOM always starts (and ends) with the exact final value,
 * so server-rendered HTML, screen readers and tests see the true amount; the animation only
 * overwrites the text node briefly after mount.
 */
export function AnimatedMoney({ paise, className, 'data-testid': testId }: { paise: number; className?: string; 'data-testid'?: string }) {
  const ref = React.useRef<HTMLSpanElement>(null);
  const reduce = useReducedMotion();
  const first = React.useRef(true);

  React.useEffect(() => {
    const el = ref.current;
    if (!el || reduce || !first.current) {
      first.current = false;
      return;
    }
    first.current = false;
    const controls = animate(0, paise, {
      duration: 0.7,
      ease: [0.22, 1, 0.36, 1],
      onUpdate: (v) => {
        el.textContent = formatINR(Math.round(v));
      },
      onComplete: () => {
        el.textContent = formatINR(paise);
      },
    });
    return () => {
      controls.stop();
      el.textContent = formatINR(paise);
    };
  }, [paise, reduce]);

  return (
    <span ref={ref} data-testid={testId} data-paise={paise} className={cn('amount', className)}>
      {formatINR(paise)}
    </span>
  );
}

export function AnimatedCount({ value, className, 'data-testid': testId }: { value: number; className?: string; 'data-testid'?: string }) {
  const ref = React.useRef<HTMLSpanElement>(null);
  const reduce = useReducedMotion();
  React.useEffect(() => {
    const el = ref.current;
    if (!el || reduce) return;
    const controls = animate(0, value, {
      duration: 0.6,
      ease: [0.22, 1, 0.36, 1],
      onUpdate: (v) => (el.textContent = String(Math.round(v))),
      onComplete: () => (el.textContent = String(value)),
    });
    return () => {
      controls.stop();
      el.textContent = String(value);
    };
  }, [value, reduce]);
  return (
    <span ref={ref} data-testid={testId} className={cn('amount', className)}>
      {value}
    </span>
  );
}
