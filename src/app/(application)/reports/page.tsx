import type { Metadata } from 'next';
import Link from 'next/link';
import { BarChart3 } from 'lucide-react';
import { MonthlyChart } from '@/components/reports/monthly-chart';
import { ReportFilters, type ReportFilterValues } from '@/components/reports/report-filters';
import { TransactionList } from '@/components/finance/transaction-list';
import { EmptyState } from '@/components/shared/empty-state';
import { Money } from '@/components/shared/money';
import { PageHeader } from '@/components/shared/page-header';
import { Pagination, parsePage } from '@/components/shared/pagination';
import { requireContext } from '@/lib/auth/context';
import { getFinanceFormOptions } from '@/lib/data/options';
import { computeFinancialSummary, percentOf } from '@/lib/financial';
import { formatPercent } from '@/lib/formatters/currency';
import { isValidISODate } from '@/lib/formatters/date';
import { VENDOR_CATEGORIES } from '@/lib/validations/schemas';
import { getMonthlyReport, getProjectReport, getTransactionReport } from '@/services/reports';

export const metadata: Metadata = { title: 'Reports' };

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const one = (v: string | string[] | undefined) => (Array.isArray(v) ? v[0] : v)?.trim() || undefined;

export default async function ReportsPage({ searchParams }: { searchParams: Promise<{ [k: string]: string | string[] | undefined }> }) {
  const ctx = await requireContext();
  const sp = await searchParams;

  const from = one(sp.from);
  const to = one(sp.to);
  const client = one(sp.client);
  const project = one(sp.project);
  const kind = one(sp.kind);
  const category = one(sp.category);
  const q = one(sp.q);
  const values: ReportFilterValues = {
    from: from && isValidISODate(from) ? from : undefined,
    to: to && isValidISODate(to) ? to : undefined,
    client: client && UUID.test(client) ? client : undefined,
    project: project && UUID.test(project) ? project : undefined,
    kind: kind === 'income' || kind === 'expense' ? kind : undefined,
    category: VENDOR_CATEGORIES.find((c) => c === category),
    q,
  };
  const rangeInvalid = Boolean(values.from && values.to && values.from > values.to);
  const filters = { from: values.from, to: values.to, clientId: values.client, projectId: values.project };
  const page = parsePage(sp.page);
  const pageSize = 15;

  const [options, projects, monthly, tx] = await Promise.all([
    getFinanceFormOptions(ctx.db),
    rangeInvalid ? Promise.resolve([]) : getProjectReport(ctx.db, filters),
    rangeInvalid ? Promise.resolve([]) : getMonthlyReport(ctx.db, filters),
    rangeInvalid ? Promise.resolve({ rows: [], total: 0 }) : getTransactionReport(ctx.db, { ...filters, kind: values.kind === 'income' || values.kind === 'expense' ? values.kind : undefined, vendorCategory: values.category, q: values.q, page, pageSize }),
  ]);

  const totals = projects.reduce(
    (a, p) => ({ value: a.value + p.total_value_paise, income: a.income + p.income_paise, expense: a.expense + p.expense_paise }),
    { value: 0, income: 0, expense: 0 },
  );
  const sum = computeFinancialSummary({ totalProjectValuePaise: totals.value, incomePaise: totals.income, expensePaise: totals.expense });
  const hasFilters = Object.values(values).some(Boolean);
  const pageParams = Object.fromEntries(Object.entries(values).map(([k, v]) => [k, v])) as Record<string, string | undefined>;

  return (
    <div>
      <PageHeader title="Reports" subtitle="Collections, spending and pending amounts across your projects." />
      <ReportFilters values={values} clients={options.clients.map((c) => ({ id: c.id, name: c.name }))} projects={options.projects} />

      {rangeInvalid && (
        <p role="alert" className="mb-6 rounded-xl border border-danger/40 bg-danger/10 px-4 py-3 text-sm font-semibold text-danger">
          The “From” date must be on or before the “To” date.
        </p>
      )}

      <section aria-label="Totals" className="mb-6 grid grid-cols-2 gap-3 lg:grid-cols-5">
        <Kpi label="Project value" testId="rep-value" paise={sum.totalProjectValuePaise} />
        <Kpi label="Income received" testId="rep-income" paise={sum.incomePaise} sub={`${formatPercent(sum.incomePercent)} collected`} />
        <Kpi label="Expenses" testId="rep-expense" paise={sum.expensePaise} sub={`${formatPercent(sum.expensePercent)} of value`} />
        <Kpi label="Pending collection" testId="rep-pending" paise={sum.pendingPaise} sub={sum.isOverCollected ? 'Over-collected' : `${formatPercent(sum.pendingPercent)} pending`} />
        <Kpi label="Cash balance" testId="rep-balance" paise={sum.cashBalancePaise} sub={`${formatPercent(sum.balancePercent)} of value`} />
      </section>
      {(values.from || values.to) && (
        <p className="-mt-3 mb-6 text-xs text-muted-foreground">
          Income and expenses are limited to the chosen dates; project value is always the full current value, so percentages show progress within that period.
        </p>
      )}

      {monthly.length > 0 && (
        <section className="surface-card mb-6 p-4 md:p-5">
          <MonthlyChart data={monthly} />
        </section>
      )}

      <section aria-labelledby="proj-h" className="mb-8">
        <h2 id="proj-h" className="mb-3 text-base font-extrabold">Project summary</h2>
        {projects.length === 0 ? (
          <EmptyState icon={<BarChart3 />} title="No projects match these filters" description={hasFilters ? 'Try widening the dates or clearing a filter.' : 'Create a project to see it here.'} />
        ) : (
          <div className="surface-card overflow-x-auto">
            <table className="w-full min-w-[56rem] text-sm" data-testid="project-report">
              <caption className="sr-only">Project-wise financial summary</caption>
              <thead>
                <tr className="border-b border-border text-left text-xs uppercase tracking-wide text-muted-foreground">
                  <th scope="col" className="px-4 py-3">Project</th>
                  <th scope="col" className="px-3 py-3 text-right">Value</th>
                  <th scope="col" className="px-3 py-3 text-right">Income</th>
                  <th scope="col" className="px-3 py-3 text-right">Income %</th>
                  <th scope="col" className="px-3 py-3 text-right">Expenses</th>
                  <th scope="col" className="px-3 py-3 text-right">Expense %</th>
                  <th scope="col" className="px-3 py-3 text-right">Pending</th>
                  <th scope="col" className="px-4 py-3 text-right">Pending %</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border">
                {projects.map((p) => {
                  const pending = p.total_value_paise - p.income_paise;
                  return (
                    <tr key={p.project_id} data-testid="project-report-row">
                      <th scope="row" className="px-4 py-3 text-left font-normal">
                        <Link href={`/dashboard/projects/${p.project_id}`} className="font-bold hover:underline">{p.project_name}</Link>
                        <span className="block text-xs text-muted-foreground">{p.client_name}</span>
                      </th>
                      <td className="px-3 py-3 text-right"><Money paise={p.total_value_paise} /></td>
                      <td className="px-3 py-3 text-right"><Money paise={p.income_paise} /></td>
                      <td className="amount px-3 py-3 text-right">{formatPercent(percentOf(p.income_paise, p.total_value_paise))}</td>
                      <td className="px-3 py-3 text-right"><Money paise={p.expense_paise} /></td>
                      <td className="amount px-3 py-3 text-right">{formatPercent(percentOf(p.expense_paise, p.total_value_paise))}</td>
                      <td className="px-3 py-3 text-right"><Money paise={pending} /></td>
                      <td className="amount px-4 py-3 text-right">{formatPercent(percentOf(pending, p.total_value_paise))}</td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </section>

      <section aria-labelledby="tx-h">
        <h2 id="tx-h" className="mb-3 text-base font-extrabold">Transaction history <span className="font-semibold text-muted-foreground">({tx.total})</span></h2>
        <TransactionList
          rows={tx.rows}
          showProject
          edit={options}
          emptyMessage={<EmptyState title="No transactions match these filters" description={hasFilters ? 'Try widening the dates or clearing a filter.' : 'Recorded income and expenses appear here.'} />}
        />
        <Pagination page={page} pageSize={pageSize} total={tx.total} pathname="/reports" searchParams={pageParams} />
      </section>
    </div>
  );
}

function Kpi({ label, paise, sub, testId }: { label: string; paise: number; sub?: string; testId: string }) {
  return (
    <div className="surface-card p-4">
      <p className="text-xs font-bold uppercase tracking-wide text-muted-foreground">{label}</p>
      <Money paise={paise} data-testid={testId} className="mt-1.5 block text-lg font-extrabold md:text-xl" />
      {sub && <p className="mt-0.5 text-xs text-muted-foreground">{sub}</p>}
    </div>
  );
}
