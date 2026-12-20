import Link from 'next/link';
import { ArrowUpRight } from 'lucide-react';
import { RecordExpenseButton } from '@/components/finance/record-buttons';
import { TransactionList } from '@/components/finance/transaction-list';
import { EmptyState } from '@/components/shared/empty-state';
import { Money } from '@/components/shared/money';
import { Pagination, parsePage } from '@/components/shared/pagination';
import { getFinanceFormOptions } from '@/lib/data/options';
import { loadProject } from '@/lib/data/project';
import { computeFinancialSummary } from '@/lib/financial/summary';
import { formatPercent } from '@/lib/formatters/currency';
import { listProjectTransactions } from '@/services/transactions';

export const metadata = { title: 'Expenses' };

export default async function ProjectExpensesPage({ params, searchParams }: { params: Promise<{ projectId: string }>; searchParams: Promise<{ page?: string; voided?: string }> }) {
  const { projectId } = await params;
  const sp = await searchParams;
  const { ctx, financials: f } = await loadProject(projectId);
  const page = parsePage(sp.page);
  const showVoided = sp.voided === '1';
  const pageSize = 20;
  const [list, options] = await Promise.all([listProjectTransactions(ctx.db, { projectId, kind: 'expense', page, pageSize, includeVoided: showVoided }), getFinanceFormOptions(ctx.db)]);
  const s = computeFinancialSummary({ totalProjectValuePaise: f.total_value_paise, incomePaise: f.income_paise, expensePaise: f.expense_paise });
  return (
    <div className="flex flex-col gap-5">
      <section aria-label="Expense summary" className="surface-card flex flex-wrap items-center justify-between gap-4 p-5">
        <div className="grid grid-cols-2 gap-x-8 gap-y-3 sm:grid-cols-3">
          <div>
            <p className="text-xs font-bold uppercase tracking-wide text-muted-foreground">Spent</p>
            <p className="text-xl font-extrabold text-expense">
              <Money paise={s.expensePaise} data-testid="expense-total" />
            </p>
          </div>
          <div>
            <p className="text-xs font-bold uppercase tracking-wide text-muted-foreground">Of project value</p>
            <p className="amount text-xl font-extrabold" data-testid="expense-percent">
              {formatPercent(s.expensePercent)}
            </p>
          </div>
          <div className="col-span-2 sm:col-span-1">
            <p className="text-xs font-bold uppercase tracking-wide text-muted-foreground">Cash balance</p>
            <p className="text-xl font-extrabold">
              <Money paise={s.cashBalancePaise} data-testid="expense-balance" />
            </p>
          </div>
        </div>
        <RecordExpenseButton vendors={options.vendors} projects={options.projects} defaultProjectId={projectId} variant="default" />
      </section>

      <div className="flex items-center justify-between">
        <h2 className="text-lg font-extrabold">Expense history</h2>
        <Link
          href={showVoided ? `/dashboard/projects/${projectId}/expenses` : `/dashboard/projects/${projectId}/expenses?voided=1`}
          className="rounded-lg px-1 text-sm font-bold text-primary hover:underline dark:text-accent"
        >
          {showVoided ? 'Hide reversed entries' : 'Show reversed entries'}
        </Link>
      </div>
      <TransactionList
        rows={list.rows}
        kind="expense"
        edit={{ clients: options.clients, projects: options.projects, vendors: options.vendors }}
        emptyMessage={<EmptyState icon={<ArrowUpRight />} title="No expenses recorded yet" description="Record payments to carpenters, electricians, suppliers and others against this project." />}
      />
      <Pagination page={page} pageSize={pageSize} total={list.total} pathname={`/dashboard/projects/${projectId}/expenses`} searchParams={{ voided: sp.voided }} />
    </div>
  );
}
