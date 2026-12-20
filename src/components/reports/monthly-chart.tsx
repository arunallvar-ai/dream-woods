'use client';
import * as React from 'react';
import { Bar, BarChart, CartesianGrid, Legend, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts';
import { formatINR, formatINRCompact } from '@/lib/formatters/currency';
import { formatMonth } from '@/lib/formatters/date';
import type { ReportMonthRow } from '@/types/db';

/** Income vs expense per month. Two series, one axis, colours from theme tokens; a table view is always available. */
export function MonthlyChart({ data }: { data: ReportMonthRow[] }) {
  const [table, setTable] = React.useState(false);
  const rows = data.map((d) => ({ ...d, label: formatMonth(d.month) }));
  return (
    <div data-testid="monthly-chart">
      <div className="mb-3 flex items-center justify-between gap-3">
        <h2 className="text-base font-extrabold">Income vs expenses by month</h2>
        <button
          type="button"
          onClick={() => setTable((v) => !v)}
          aria-pressed={table}
          className="rounded-lg px-2 py-1 text-sm font-bold text-primary hover:underline dark:text-accent"
        >
          {table ? 'Show chart' : 'Show as table'}
        </button>
      </div>
      {table ? (
        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <caption className="sr-only">Monthly income and expenses</caption>
            <thead>
              <tr className="text-left text-xs uppercase tracking-wide text-muted-foreground">
                <th scope="col" className="py-2 pr-4">Month</th>
                <th scope="col" className="py-2 pr-4 text-right">Income</th>
                <th scope="col" className="py-2 text-right">Expenses</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-border">
              {rows.map((r) => (
                <tr key={r.month}>
                  <th scope="row" className="py-2 pr-4 text-left font-semibold">{r.label}</th>
                  <td className="amount py-2 pr-4 text-right">{formatINR(r.income_paise)}</td>
                  <td className="amount py-2 text-right">{formatINR(r.expense_paise)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      ) : (
        <div className="h-64 w-full md:h-80" role="img" aria-label={`Bar chart of income and expenses for ${rows.length} month${rows.length === 1 ? '' : 's'}. Use “Show as table” for exact figures.`}>
          <ResponsiveContainer width="100%" height="100%" minWidth={0}>
            <BarChart data={rows} margin={{ top: 8, right: 8, bottom: 0, left: 0 }} barGap={2}>
              <CartesianGrid vertical={false} stroke="var(--border)" />
              <XAxis dataKey="label" tickLine={false} axisLine={{ stroke: 'var(--border)' }} tick={{ fill: 'var(--muted-foreground)', fontSize: 12 }} />
              <YAxis width={56} tickLine={false} axisLine={false} tick={{ fill: 'var(--muted-foreground)', fontSize: 12 }} tickFormatter={(v: number) => formatINRCompact(v)} />
              <Tooltip
                cursor={{ fill: 'var(--muted)', opacity: 0.5 }}
                formatter={(v) => formatINR(Number(v))}
                contentStyle={{ background: 'var(--card)', border: '1px solid var(--border)', borderRadius: 12, color: 'var(--foreground)' }}
              />
              <Legend iconType="circle" wrapperStyle={{ fontSize: 13 }} />
              <Bar dataKey="income_paise" name="Income" fill="var(--chart-income)" radius={[4, 4, 0, 0]} maxBarSize={36} />
              <Bar dataKey="expense_paise" name="Expenses" fill="var(--chart-expense)" radius={[4, 4, 0, 0]} maxBarSize={36} />
            </BarChart>
          </ResponsiveContainer>
        </div>
      )}
    </div>
  );
}
