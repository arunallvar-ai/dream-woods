import Link from 'next/link';
import { ArrowDownLeft } from 'lucide-react';
import { RecordIncomeButton } from '@/components/finance/record-buttons';
import { TransactionList } from '@/components/finance/transaction-list';
import { EmptyState } from '@/components/shared/empty-state';
import { Money } from '@/components/shared/money';
import { Pagination, parsePage } from '@/components/shared/pagination';
import { getFinanceFormOptions } from '@/lib/data/options';
import { loadProject } from '@/lib/data/project';
import { computeFinancialSummary } from '@/lib/financial/summary';
import { formatPercent } from '@/lib/formatters/currency';
import { listProjectTransactions } from '@/services/transactions';

export const metadata = { title: 'Income' };

export default async function ProjectIncomePage({ params, searchParams }: { params: Promise<{ projectId: string }>; searchParams: Promise<{ page?: string; voided?: string }> }) {
  const { projectId } = await params;
  const sp = await searchParams;
  const { ctx, financials: f } = await loadProject(projectId);
  const page = parsePage(sp.page);
  const showVoided = sp.voided === '1';
  const pageSize = 20;
  const [list, options] = await Promise.all([listProjectTransactions(ctx.db, { projectId, kind: 'income', page, pageSize, includeVoided: showVoided }), getFinanceFormOptions(ctx.db)]);
  const s = computeFinancialSummary({ totalProjectValuePaise: f.total_value_paise, incomePaise: f.income_paise, expensePaise: f.expense_paise });
  return (
    <div className="flex flex-col gap-5">
      <section aria-label="Income summary" className="surface-card flex flex-wrap items-center justify-between gap-4 p-5">
        <div className="grid grid-cols-2 gap-x-8 gap-y-3 sm:grid-cols-3">
          <div>
            <p className="text-xs font-bold uppercase tracking-wide text-muted-foreground">Received</p>
            <p className="text-xl font-extrabold text-income">
              <Money paise={s.incomePaise} data-testid="income-total" />
            </p>
          </div>
          <div>
            <p className="text-xs font-bold uppercase tracking-wide text-muted-foreground">Collected</p>
            <p className="amount text-xl font-extrabold" data-testid="income-percent">
              {formatPercent(s.incomePercent)}
            </p>
          </div>
          <div className="col-span-2 sm:col-span-1">
            <p className="text-xs font-bold uppercase tracking-wide text-muted-foreground">{s.pendingPaise < 0 ? 'Over-collected' : 'Pending'}</p>
            <p className="text-xl font-extrabold">
              <Money paise={Math.abs(s.pendingPaise)} data-testid="income-pending" />
            </p>
          </div>
        </div>
        <RecordIncomeButton clients={options.clients} projects={options.projects} defaults={{ clientId: f.client_id, projectId }} />
      </section>

      <div className="flex items-center justify-between">
        <h2 className="text-lg font-extrabold">Payment history</h2>
        <Link
          href={showVoided ? `/dashboard/projects/${projectId}/income` : `/dashboard/projects/${projectId}/income?voided=1`}
          className="rounded-lg px-1 text-sm font-bold text-primary hover:underline dark:text-accent"
        >
          {showVoided ? 'Hide reversed entries' : 'Show reversed entries'}
        </Link>
      </div>
      <TransactionList
        rows={list.rows}
        kind="income"
        edit={{ clients: options.clients, projects: options.projects, vendors: options.vendors }}
        emptyMessage={<EmptyState icon={<ArrowDownLeft />} title="No payments recorded yet" description="Record each payment from the client — advance, stage payments, final settlement — as a separate entry." />}
      />
      <Pagination page={page} pageSize={pageSize} total={list.total} pathname={`/dashboard/projects/${projectId}/income`} searchParams={{ voided: sp.voided }} />
    </div>
  );
}
