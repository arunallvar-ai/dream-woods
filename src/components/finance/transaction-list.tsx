'use client';
import * as React from 'react';
import Link from 'next/link';
import { ArrowDownLeft, ArrowUpRight, MoreVertical, Pencil, Undo2 } from 'lucide-react';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from '@/components/ui/dropdown-menu';
import { Input } from '@/components/ui/input';
import { ConfirmDialog } from '@/components/shared/confirm-dialog';
import { FormDialog } from '@/components/shared/form-dialog';
import { Money } from '@/components/shared/money';
import { voidTransactionAction } from '@/features/income/actions';
import { formatDate } from '@/lib/formatters/date';
import { cn } from '@/lib/utils/cn';
import type { TransactionListItem } from '@/types/db';
import { ExpenseForm } from './expense-form';
import { IncomeForm, type ClientOption, type ProjectOptionItem } from './income-form';

export interface EditContext {
  clients: ClientOption[];
  projects: ProjectOptionItem[];
  vendors: { id: string; name: string; category: string }[];
}

function RowActions({ row, edit }: { row: TransactionListItem; edit: EditContext }) {
  const [editOpen, setEditOpen] = React.useState(false);
  const [voidOpen, setVoidOpen] = React.useState(false);
  const [reason, setReason] = React.useState('');
  const label = row.kind === 'income' ? 'payment' : 'expense';
  return (
    <>
      <DropdownMenu>
        <DropdownMenuTrigger asChild>
          <Button variant="ghost" size="icon-sm" aria-label={`Actions for ${label} of ₹${row.amount_paise / 100}`} data-testid="row-actions">
            <MoreVertical />
          </Button>
        </DropdownMenuTrigger>
        <DropdownMenuContent>
          <DropdownMenuItem onSelect={() => setEditOpen(true)} data-testid="row-edit">
            <Pencil /> Edit
          </DropdownMenuItem>
          <DropdownMenuItem onSelect={() => setVoidOpen(true)} className="text-danger [&_svg]:text-danger" data-testid="row-reverse">
            <Undo2 /> Reverse entry
          </DropdownMenuItem>
        </DropdownMenuContent>
      </DropdownMenu>

      <FormDialog open={editOpen} onOpenChange={setEditOpen} title={row.kind === 'income' ? 'Edit payment received' : 'Edit expense'}>
        {(close) =>
          row.kind === 'income' ? (
            <IncomeForm clients={edit.clients} projects={edit.projects} entry={row} onDone={close} />
          ) : (
            <ExpenseForm vendors={edit.vendors} projects={edit.projects} entry={row} onDone={close} />
          )
        }
      </FormDialog>

      <ConfirmDialog
        open={voidOpen}
        onOpenChange={(o) => {
          setVoidOpen(o);
          if (!o) setReason('');
        }}
        title={`Reverse this ${label}?`}
        description={
          <>
            <Money paise={row.amount_paise} className="font-bold text-foreground" /> dated {formatDate(row.paid_on)} will no longer count towards any total. It stays visible in history and the audit log, and this cannot be undone.
          </>
        }
        confirmLabel="Reverse entry"
        onConfirm={() => voidTransactionAction({ id: row.id, reason })}
      >
        <label className="flex flex-col gap-1.5 text-[13px] font-semibold">
          Reason (optional)
          <Input value={reason} onChange={(e) => setReason(e.target.value)} maxLength={500} placeholder="e.g. Entered twice" />
        </label>
      </ConfirmDialog>
    </>
  );
}

/**
 * One responsive structure: stacked cards on phones, a table-like grid from `md` up.
 * (A single DOM tree — no duplicated mobile/desktop markup.)
 */
export function TransactionList({
  rows,
  kind,
  edit,
  showProject = false,
  emptyMessage,
}: {
  rows: TransactionListItem[];
  kind?: 'income' | 'expense';
  edit?: EditContext;
  showProject?: boolean;
  emptyMessage?: React.ReactNode;
}) {
  if (rows.length === 0) return <>{emptyMessage}</>;
  const cols = showProject ? 'md:grid-cols-[7rem_1.4fr_1fr_9rem_2.5rem]' : 'md:grid-cols-[7rem_1fr_9rem_2.5rem]';
  return (
    <div className="surface-card overflow-hidden" data-testid="transaction-list">
      <div className={cn('hidden gap-4 border-b border-border px-5 py-3 text-xs font-bold uppercase tracking-wide text-muted-foreground md:grid', cols)} aria-hidden>
        <span>Date</span>
        <span>{kind === 'income' ? 'Payment' : kind === 'expense' ? 'Paid to · Purpose' : 'Details'}</span>
        {showProject && <span>Project · Client</span>}
        <span className="text-right">Amount</span>
        <span />
      </div>
      <ul role="list" className="divide-y divide-border">
        {rows.map((r) => {
          const income = r.kind === 'income';
          const payee = r.vendors?.name ?? r.payee_name;
          const voided = Boolean(r.voided_at);
          const subline = showProject ? [r.projects?.name, r.clients?.name].filter(Boolean).join(' · ') : income ? '' : (r.note ?? '');
          return (
            <li
              key={r.id}
              data-testid="transaction-row"
              data-kind={r.kind}
              data-voided={voided || undefined}
              className={cn('flex items-center gap-3 px-4 py-3.5 md:grid md:gap-4 md:px-5', cols, voided && 'opacity-60')}
            >
              <span aria-hidden className={cn('grid size-10 shrink-0 place-items-center rounded-xl md:hidden', income ? 'bg-income-soft text-income' : 'bg-expense-soft text-expense')}>
                {income ? <ArrowDownLeft className="size-5" /> : <ArrowUpRight className="size-5" />}
              </span>
              <div className="min-w-0 flex-1 md:contents">
                <p className="text-xs font-semibold text-muted-foreground md:text-sm md:text-foreground">{formatDate(r.paid_on)}</p>
                <div className="min-w-0">
                  <p className={cn('truncate text-sm font-bold', voided && 'line-through')}>
                    {income ? r.note || 'Payment received' : `${payee ?? 'Unknown'}${r.purpose ? ` · ${r.purpose}` : ''}`}
                  </p>
                  {subline && <p className={cn('truncate text-xs text-muted-foreground', showProject && 'md:hidden')}>{subline}</p>}
                  {voided && (
                    <Badge tone="danger" className="mt-1">
                      Reversed{r.void_reason ? ` — ${r.void_reason}` : ''}
                    </Badge>
                  )}
                </div>
                {showProject && (
                  <div className="hidden min-w-0 md:block">
                    {r.projects?.name && (
                      <Link href={`/dashboard/projects/${r.project_id}`} className="block truncate text-sm font-semibold hover:underline">
                        {r.projects.name}
                      </Link>
                    )}
                    <p className="truncate text-xs text-muted-foreground">{r.clients?.name}</p>
                  </div>
                )}
              </div>
              <div className="flex shrink-0 items-center gap-1 md:contents">
                <p className={cn('amount text-right text-[15px] font-extrabold md:text-sm', income ? 'text-income' : 'text-expense', voided && 'line-through')}>
                  <span className="sr-only">{income ? 'Income' : 'Expense'} </span>
                  {income ? '+' : '−'}
                  <Money paise={r.amount_paise} className="!text-inherit" />
                </p>
                <div className="md:justify-self-end">{edit && !voided ? <RowActions row={r} edit={edit} /> : <span className="block size-9" />}</div>
              </div>
            </li>
          );
        })}
      </ul>
    </div>
  );
}
