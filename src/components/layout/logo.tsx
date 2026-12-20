import { cn } from '@/lib/utils/cn';

/** Dream Woods mark: an arch (architecture) holding growth rings (wood). Uses currentColor + theme tokens. */
export function LogoMark({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 40 40" role="img" aria-label="Dream Woods" className={cn('size-9', className)}>
      <rect width="40" height="40" rx="12" className="fill-primary" />
      <path d="M10 31V19a10 10 0 0 1 20 0v12" fill="none" stroke="var(--primary-foreground)" strokeWidth="2.4" strokeLinecap="round" />
      <path d="M15 31V20a5 5 0 0 1 10 0v11" fill="none" stroke="var(--primary-foreground)" strokeOpacity="0.8" strokeWidth="2.4" strokeLinecap="round" />
      <circle cx="20" cy="26" r="1.8" fill="var(--accent)" />
    </svg>
  );
}

export function Wordmark({ className, subtitle = false }: { className?: string; subtitle?: boolean }) {
  return (
    <div className={cn('flex items-center gap-2.5', className)}>
      <LogoMark />
      <div className="leading-tight">
        <p className="text-[15px] font-extrabold uppercase tracking-[0.14em]">Dream Woods</p>
        {subtitle && <p className="text-[11px] font-medium text-muted-foreground">Interior Design &amp; Project Management</p>}
      </div>
    </div>
  );
}
