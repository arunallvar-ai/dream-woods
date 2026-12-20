import type { DashboardTotals, ReportMonthRow, ReportProjectRow, TransactionListItem } from '@/types/db';
import { DEFAULT_PAGE_SIZE, pageRange, safeSearch, type Db } from './db';
import { fromPgError } from './errors';

export async function getDashboardTotals(db: Db): Promise<DashboardTotals> {
  const { data, error } = await db.rpc('dashboard_totals');
  if (error) throw fromPgError(error);
  const row = Array.isArray(data) ? data[0] : data;
  return (row as DashboardTotals | undefined) ?? { active_projects: 0, total_clients: 0, income_paise: 0, expense_paise: 0 };
}

export interface ReportFilters {
  from?: string;
  to?: string;
  clientId?: string;
  projectId?: string;
}

const rpcArgs = (f: ReportFilters) => ({
  p_from: f.from || null,
  p_to: f.to || null,
  p_client_id: f.clientId || null,
  p_project_id: f.projectId || null,
});

export async function getProjectReport(db: Db, f: ReportFilters): Promise<ReportProjectRow[]> {
  const { data, error } = await db.rpc('report_project_summary', rpcArgs(f));
  if (error) throw fromPgError(error);
  return (data ?? []) as ReportProjectRow[];
}

export async function getMonthlyReport(db: Db, f: ReportFilters): Promise<ReportMonthRow[]> {
  const { data, error } = await db.rpc('report_monthly', rpcArgs(f));
  if (error) throw fromPgError(error);
  return (data ?? []) as ReportMonthRow[];
}

export interface TransactionReportFilters extends ReportFilters {
  kind?: 'income' | 'expense';
  vendorCategory?: string;
  q?: string;
  page?: number;
  pageSize?: number;
}

export async function getTransactionReport(db: Db, f: TransactionReportFilters): Promise<{ rows: TransactionListItem[]; total: number }> {
  const pageSize = f.pageSize ?? DEFAULT_PAGE_SIZE;
  const [from, to] = pageRange(f.page ?? 1, pageSize);
  const select = f.vendorCategory
    ? '*, vendors!inner(name, category), projects(name), clients(name)'
    : '*, vendors(name, category), projects(name), clients(name)';
  let query = db
    .from('transactions')
    .select(select, { count: 'exact' })
    .is('voided_at', null)
    .order('paid_on', { ascending: false })
    .order('created_at', { ascending: false })
    .range(from, to);
  if (f.kind) query = query.eq('kind', f.kind);
  if (f.clientId) query = query.eq('client_id', f.clientId);
  if (f.projectId) query = query.eq('project_id', f.projectId);
  if (f.from) query = query.gte('paid_on', f.from);
  if (f.to) query = query.lte('paid_on', f.to);
  if (f.vendorCategory) query = query.eq('vendors.category', f.vendorCategory);
  const q = safeSearch(f.q);
  if (q) query = query.or(`purpose.ilike.*${q}*,note.ilike.*${q}*,payee_name.ilike.*${q}*`);
  const { data, error, count } = await query;
  if (error) throw fromPgError(error);
  return { rows: (data ?? []) as unknown as TransactionListItem[], total: count ?? 0 };
}
