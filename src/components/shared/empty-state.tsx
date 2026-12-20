import { cn } from '@/lib/utils/cn';

export function EmptyState({ icon, title, description, action, className }: { icon?: React.ReactNode; title: string; description?: string; action?: React.ReactNode; className?: string }) {
  return (
    <div className={cn('flex flex-col items-center gap-3 rounded-[var(--radius-xl)] border border-dashed border-border bg-card/50 px-6 py-10 text-center', className)}>
      {icon && <div className="grid size-12 place-items-center rounded-2xl bg-surface text-muted-foreground [&_svg]:size-6">{icon}</div>}
      <p className="text-base font-bold">{title}</p>
      {description && <p className="max-w-sm text-sm text-muted-foreground">{description}</p>}
      {action}
    </div>
  );
}
