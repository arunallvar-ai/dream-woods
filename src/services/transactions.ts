import type { ExpenseFormValues, IncomeFormValues } from '@/lib/validations/schemas';
import type { TransactionListItem, TransactionRow } from '@/types/db';
import { DEFAULT_PAGE_SIZE, pageRange, unwrap, unwrapVersioned, type Db } from './db';
import { fromPgError, isUniqueViolation } from './errors';

const SELECT = '*, vendors(name, category), projects(name), clients(name)';

export interface ListProjectTransactionsOptions {
  projectId: string;
  kind: 'income' | 'expense';
  includeVoided?: boolean;
  page?: number;
  pageSize?: number;
}

export async function listProjectTransactions(
  db: Db,
  opts: ListProjectTransactionsOptions,
): Promise<{ rows: TransactionListItem[]; total: number }> {
  const pageSize = opts.pageSize ?? DEFAULT_PAGE_SIZE;
  const [from, to] = pageRange(opts.page ?? 1, pageSize);
  let query = db
    .from('transactions')
    .select(SELECT, { count: 'exact' })
    .eq('project_id', opts.projectId)
    .eq('kind', opts.kind)
    .order('paid_on', { ascending: false })
    .order('created_at', { ascending: false })
    .range(from, to);
  if (!opts.includeVoided) query = query.is('voided_at', null);
  const { data, error, count } = await query;
  if (error) throw fromPgError(error);
  return { rows: (data ?? []) as TransactionListItem[], total: count ?? 0 };
}

export async function getTransaction(db: Db, id: string): Promise<TransactionRow | null> {
  const { data, error } = await db.from('transactions').select('*').eq('id', id).maybeSingle();
  if (error) throw fromPgError(error);
  return (data as TransactionRow | null) ?? null;
}

async function insertTransaction(db: Db, workspaceId: string, row: Record<string, unknown>, requestId: string | undefined): Promise<TransactionRow> {
  const res = await db
    .from('transactions')
    .insert({ ...row, workspace_id: workspaceId, request_id: requestId ?? null })
    .select('*')
    .single();
  if (isUniqueViolation(res.error) && requestId) {
    const existing = await db.from('transactions').select('*').eq('workspace_id', workspaceId).eq('request_id', requestId).maybeSingle();
    if (existing.data) return existing.data as TransactionRow;
  }
  return unwrap(res as { data: TransactionRow | null; error: typeof res.error });
}

export async function createIncome(db: Db, workspaceId: string, v: IncomeFormValues): Promise<TransactionRow> {
  return insertTransaction(
    db,
    workspaceId,
    { project_id: v.projectId, client_id: v.clientId, kind: 'income', amount_paise: v.amount, paid_on: v.paidOn, note: v.note },
    v.requestId,
  );
}

export async function createExpense(db: Db, workspaceId: string, clientIdOfProject: string, v: ExpenseFormValues): Promise<TransactionRow> {
  return insertTransaction(
    db,
    workspaceId,
    {
      project_id: v.projectId,
      client_id: clientIdOfProject, // overwritten by the database trigger with the project's real client
      kind: 'expense',
      amount_paise: v.amount,
      paid_on: v.paidOn,
      vendor_id: v.vendorId,
      payee_name: v.payeeName,
      purpose: v.purpose,
      note: v.note,
    },
    v.requestId,
  );
}

export async function updateIncome(db: Db, id: string, v: IncomeFormValues, expectedVersion: number): Promise<TransactionRow> {
  const res = await db
    .from('transactions')
    .update({ project_id: v.projectId, amount_paise: v.amount, paid_on: v.paidOn, note: v.note })
    .eq('id', id)
    .eq('kind', 'income')
    .is('voided_at', null)
    .eq('row_version', expectedVersion)
    .select('*')
    .maybeSingle();
  return unwrapVersioned(res as { data: TransactionRow | null; error: typeof res.error });
}

export async function updateExpense(db: Db, id: string, v: ExpenseFormValues, expectedVersion: number): Promise<TransactionRow> {
  const res = await db
    .from('transactions')
    .update({
      project_id: v.projectId,
      amount_paise: v.amount,
      paid_on: v.paidOn,
      vendor_id: v.vendorId,
      payee_name: v.payeeName,
      purpose: v.purpose,
      note: v.note,
    })
    .eq('id', id)
    .eq('kind', 'expense')
    .is('voided_at', null)
    .eq('row_version', expectedVersion)
    .select('*')
    .maybeSingle();
  return unwrapVersioned(res as { data: TransactionRow | null; error: typeof res.error });
}

/** Reversal, not deletion: the entry stays in history (and the audit log) but no longer counts in any total. */
export async function voidTransaction(db: Db, id: string, userId: string, reason: string | null): Promise<TransactionRow> {
  const res = await db
    .from('transactions')
    .update({ voided_at: new Date().toISOString(), voided_by: userId, void_reason: reason })
    .eq('id', id)
    .is('voided_at', null)
    .select('*')
    .maybeSingle();
  return unwrap(res as { data: TransactionRow | null; error: typeof res.error });
}
