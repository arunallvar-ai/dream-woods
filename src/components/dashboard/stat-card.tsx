import Link from 'next/link';
import { cn } from '@/lib/utils/cn';

export type StatTone = 'primary' | 'income' | 'expense' | 'neutral';

const toneStyles: Record<StatTone, { icon: string; glow: string }> = {
  primary: { icon: 'bg-primary/15 text-primary dark:text-accent', glow: 'from-primary/10' },
  income: { icon: 'bg-income-soft text-income', glow: 'from-income/10' },
  expense: { icon: 'bg-expense-soft text-expense', glow: 'from-expense/10' },
  neutral: { icon: 'bg-surface text-foreground', glow: 'from-foreground/5' },
};

export function StatCard({
  title,
  icon,
  tone = 'primary',
  href,
  children,
  index = 0,
  testId,
}: {
  title: string;
  icon: React.ReactNode;
  tone?: StatTone;
  href?: string;
  children: React.ReactNode;
  index?: number;
  testId?: string;
}) {
  const body = (
    <>
      <div className={cn('pointer-events-none absolute inset-0 bg-gradient-to-br to-transparent opacity-80', toneStyles[tone].glow)} aria-hidden />
      <div className="relative flex items-center justify-between">
        <h2 className="text-[13px] font-bold text-muted-foreground">{title}</h2>
        <span className={cn('grid size-9 place-items-center rounded-xl [&_svg]:size-[18px]', toneStyles[tone].icon)}>{icon}</span>
      </div>
      <p className="relative mt-3 text-2xl font-extrabold tracking-tight md:text-[1.7rem]">{children}</p>
    </>
  );
  const cls = 'surface-card relative block animate-fade-up overflow-hidden p-4 md:p-5';
  const style = { animationDelay: `${index * 60}ms` };
  return href ? (
    <Link href={href} data-testid={testId} className={cn(cls, 'transition-all duration-200 hover:-translate-y-0.5 hover:border-primary/40 active:scale-[0.98]')} style={style}>
      {body}
    </Link>
  ) : (
    <div data-testid={testId} className={cls} style={style}>
      {body}
    </div>
  );
}
