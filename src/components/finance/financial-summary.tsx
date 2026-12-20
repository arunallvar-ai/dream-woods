import { ArrowDownLeft, ArrowUpRight, Hourglass, Wallet } from 'lucide-react';
import { Badge } from '@/components/ui/badge';
import { ProgressBar } from '@/components/ui/progress';
import { AnimatedMoney } from '@/components/shared/animated-number';
import { Money } from '@/components/shared/money';
import { computeFinancialSummary } from '@/lib/financial/summary';
import { formatINR, formatPercent } from '@/lib/formatters/currency';
import { cn } from '@/lib/utils/cn';
import type { ProjectFinancialsRow } from '@/types/db';

function Metric({
  icon,
  title,
  amount,
  amountId,
  percent,
  percentId,
  percentLabel,
  tone,
  note,
  badge,
  barValue,
  className,
}: {
  icon: React.ReactNode;
  title: string;
  amount: number;
  amountId: string;
  percent: number | null;
  percentId: string;
  percentLabel: string;
  tone: 'income' | 'expense' | 'pending' | 'primary';
  note?: React.ReactNode;
  badge?: React.ReactNode;
  barValue?: number | null;
  className?: string;
}) {
  const toneText = { income: 'text-income', expense: 'text-expense', pending: 'text-pending', primary: 'text-primary dark:text-accent' }[tone];
  const toneBg = { income: 'bg-income-soft', expense: 'bg-expense-soft', pending: 'bg-pending-soft', primary: 'bg-primary/15' }[tone];
  return (
    <article className={cn('surface-card flex animate-fade-up flex-col gap-3 p-4 md:p-5', className)}>
      <div className="flex items-center justify-between gap-2">
        <div className="flex items-center gap-2.5">
          <span className={cn('grid size-9 place-items-center rounded-xl [&_svg]:size-[18px]', toneBg, toneText)}>{icon}</span>
          <h3 className="text-sm font-bold text-muted-foreground">{title}</h3>
        </div>
        {badge}
      </div>
      <p className="text-[1.65rem] font-extrabold leading-none tracking-tight md:text-3xl">
        <Money paise={amount} data-testid={amountId} />
      </p>
      <div className="flex flex-col gap-1.5">
        <div className="flex items-baseline justify-between text-[13px]">
          <span className="text-muted-foreground">{percentLabel}</span>
          <span data-testid={percentId} className={cn('amount text-base font-extrabold', toneText)}>
            {formatPercent(percent)}
          </span>
        </div>
        <ProgressBar value={barValue === undefined ? percent : barValue} tone={tone} label={`${title}: ${formatPercent(percent)}`} />
      </div>
      {note && <p className="text-xs text-muted-foreground">{note}</p>}
    </article>
  );
}

/** The project financial overview: value, income %, expense %, pending collection, cash balance. */
export function FinancialSummary({ project }: { project: ProjectFinancialsRow }) {
  const s = computeFinancialSummary({
    totalProjectValuePaise: project.total_value_paise,
    incomePaise: project.income_paise,
    expensePaise: project.expense_paise,
  });
  return (
    <section aria-label="Financial summary" className="flex flex-col gap-3 md:gap-4">
      <div className="hero-card animate-fade-up p-5 md:p-7">
        <p className="text-sm font-semibold text-white/90">Total project value</p>
        <p className="mt-1.5 text-4xl font-extrabold tracking-tight md:text-5xl">
          <AnimatedMoney paise={s.totalProjectValuePaise} data-testid="summary-total" />
        </p>
        <p className="mt-3 flex flex-wrap gap-x-4 gap-y-1 text-[13px] text-white/90">
          <span>
            Finalised incl. GST <strong className="amount text-white">{formatINR(project.finalised_total_paise)}</strong>
          </span>
          <span>
            Additional work incl. GST <strong className="amount text-white">{formatINR(project.additional_base_paise + project.additional_gst_paise)}</strong>
          </span>
        </p>
        {!s.hasValue && <p className="mt-3 rounded-xl bg-black/15 px-3 py-2 text-[13px] text-white/90">No finalised value yet — percentages will appear once a value is set.</p>}
      </div>

      <div className="grid gap-3 md:grid-cols-2 md:gap-4">
        <Metric
          icon={<ArrowDownLeft />}
          title="Income received"
          amount={s.incomePaise}
          amountId="summary-income"
          percent={s.incomePercent}
          percentId="summary-income-pct"
          percentLabel="Collected of project value"
          tone="income"
          badge={s.isOverCollected ? <Badge tone="income">Over-collected</Badge> : undefined}
          note={s.isOverCollected ? `Clients have paid ${formatINR(s.overCollectedPaise)} more than the project value.` : undefined}
        />
        <Metric
          icon={<ArrowUpRight />}
          title="Expenses"
          amount={s.expensePaise}
          amountId="summary-expense"
          percent={s.expensePercent}
          percentId="summary-expense-pct"
          percentLabel="Spent of project value"
          tone="expense"
          badge={s.isOverSpent ? <Badge tone="danger">Above project value</Badge> : undefined}
        />
        <Metric
          icon={<Hourglass />}
          title="Pending collection"
          amount={s.pendingPaise}
          amountId="summary-pending"
          percent={s.pendingPercent}
          percentId="summary-pending-pct"
          percentLabel="Still to collect"
          tone="pending"
          note={s.pendingPaise < 0 ? 'Negative because the client has paid more than the project value.' : undefined}
          barValue={s.pendingPercent === null ? null : Math.max(0, s.pendingPercent)}
        />
        <Metric
          icon={<Wallet />}
          title="Cash balance"
          amount={s.cashBalancePaise}
          amountId="summary-balance"
          percent={s.balancePercent}
          percentId="summary-balance-pct"
          percentLabel="Of project value"
          tone="primary"
          badge={s.isNegativeBalance ? <Badge tone="danger">Negative</Badge> : undefined}
          note="Recorded receipts minus recorded expenses — not necessarily your bank balance."
          barValue={s.balancePercent === null ? null : Math.max(0, s.balancePercent)}
        />
      </div>
    </section>
  );
}
