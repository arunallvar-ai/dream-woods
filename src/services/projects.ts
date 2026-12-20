import type { ProjectFormValues, ProjectStatus } from '@/lib/validations/schemas';
import type { ProjectFinancialsRow, ProjectRow } from '@/types/db';
import { DEFAULT_PAGE_SIZE, pageRange, safeSearch, unwrap, unwrapVersioned, type Db } from './db';
import { fromPgError, isUniqueViolation } from './errors';

export type ProjectOption = Pick<ProjectFinancialsRow, 'project_id' | 'project_name' | 'client_id' | 'client_name' | 'status'>;

export interface ListProjectsOptions {
  q?: string;
  clientId?: string;
  status?: ProjectStatus;
  page?: number;
  pageSize?: number;
}

export async function listProjects(db: Db, opts: ListProjectsOptions = {}): Promise<{ rows: ProjectFinancialsRow[]; total: number }> {
  const pageSize = opts.pageSize ?? DEFAULT_PAGE_SIZE;
  const [from, to] = pageRange(opts.page ?? 1, pageSize);
  let query = db
    .from('project_financials')
    .select('*', { count: 'exact' })
    .order('last_activity_at', { ascending: false })
    .order('project_name', { ascending: true })
    .range(from, to);
  if (opts.clientId) query = query.eq('client_id', opts.clientId);
  if (opts.status) query = query.eq('status', opts.status);
  const q = safeSearch(opts.q);
  if (q) query = query.or(`project_name.ilike.*${q}*,client_name.ilike.*${q}*`);
  const { data, error, count } = await query;
  if (error) throw fromPgError(error);
  return { rows: (data ?? []) as ProjectFinancialsRow[], total: count ?? 0 };
}

export async function listRecentProjects(db: Db, limit = 5): Promise<ProjectFinancialsRow[]> {
  const { data, error } = await db.from('project_financials').select('*').order('last_activity_at', { ascending: false }).limit(limit);
  if (error) throw fromPgError(error);
  return (data ?? []) as ProjectFinancialsRow[];
}

export async function listProjectOptions(db: Db): Promise<ProjectOption[]> {
  const { data, error } = await db
    .from('project_financials')
    .select('project_id, project_name, client_id, client_name, status')
    .order('project_name')
    .limit(1000);
  if (error) throw fromPgError(error);
  return (data ?? []) as ProjectOption[];
}

export async function getProjectFinancials(db: Db, id: string): Promise<ProjectFinancialsRow | null> {
  const { data, error } = await db.from('project_financials').select('*').eq('project_id', id).maybeSingle();
  if (error) throw fromPgError(error);
  return (data as ProjectFinancialsRow | null) ?? null;
}

export async function getProjectRow(db: Db, id: string): Promise<ProjectRow | null> {
  const { data, error } = await db.from('projects').select('*').eq('id', id).maybeSingle();
  if (error) throw fromPgError(error);
  return (data as ProjectRow | null) ?? null;
}

const DUP_NAME = 'This client already has a project with that name. Choose a different name.';

export async function createProject(db: Db, workspaceId: string, v: ProjectFormValues): Promise<ProjectRow> {
  const row = {
    workspace_id: workspaceId,
    client_id: v.clientId,
    project_type_id: v.projectTypeId,
    name: v.name,
    status: v.status,
    proposal_paise: v.proposal,
    finalised_base_paise: v.finalised,
    gst_enabled: v.gstEnabled,
    gst_rate_bps: v.gstRateBps,
    request_id: v.requestId ?? null,
  };
  const res = await db.from('projects').insert(row).select('*').single();
  if (isUniqueViolation(res.error) && v.requestId) {
    const existing = await db.from('projects').select('*').eq('workspace_id', workspaceId).eq('request_id', v.requestId).maybeSingle();
    if (existing.data) return existing.data as ProjectRow;
  }
  return unwrap(res as { data: ProjectRow | null; error: typeof res.error }, { duplicate: DUP_NAME });
}

/** The client of a project can never be changed (transactions are derived from it). */
export async function updateProject(db: Db, id: string, v: ProjectFormValues, expectedVersion: number): Promise<ProjectRow> {
  const res = await db
    .from('projects')
    .update({
      project_type_id: v.projectTypeId,
      name: v.name,
      status: v.status,
      proposal_paise: v.proposal,
      finalised_base_paise: v.finalised,
      gst_enabled: v.gstEnabled,
      gst_rate_bps: v.gstRateBps,
    })
    .eq('id', id)
    .eq('row_version', expectedVersion)
    .select('*')
    .maybeSingle();
  return unwrapVersioned(res as { data: ProjectRow | null; error: typeof res.error }, { duplicate: DUP_NAME });
}

/** Succeeds only for a project with no additional work or transactions (FK RESTRICT). */
export async function deleteProject(db: Db, id: string): Promise<void> {
  const { error } = await db.from('projects').delete().eq('id', id);
  if (error) throw fromPgError(error);
}
