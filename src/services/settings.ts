import type { GstRateRow, ProjectTypeRow, WorkspaceSettingsRow } from '@/types/db';
import { unwrap, unwrapVersioned, type Db } from './db';
import { fromPgError } from './errors';

// ───────── workspace settings ─────────
export async function getWorkspaceSettings(db: Db, workspaceId: string): Promise<WorkspaceSettingsRow> {
  const res = await db.from('workspace_settings').select('*').eq('workspace_id', workspaceId).maybeSingle();
  return unwrap(res as { data: WorkspaceSettingsRow | null; error: typeof res.error });
}

export async function updateWorkspaceSettings(
  db: Db,
  workspaceId: string,
  v: { gstOnFinalisedEnabled: boolean; gstOnAdditionalWorkEnabled: boolean; requireClientContact: boolean },
): Promise<WorkspaceSettingsRow> {
  const res = await db
    .from('workspace_settings')
    .update({
      gst_on_finalised_enabled: v.gstOnFinalisedEnabled,
      gst_on_additional_work_enabled: v.gstOnAdditionalWorkEnabled,
      require_client_contact: v.requireClientContact,
    })
    .eq('workspace_id', workspaceId)
    .select('*')
    .maybeSingle();
  return unwrap(res as { data: WorkspaceSettingsRow | null; error: typeof res.error });
}

// ───────── project types ─────────
export async function listProjectTypes(db: Db, opts: { includeArchived?: boolean; q?: string } = {}): Promise<ProjectTypeRow[]> {
  let query = db.from('project_types').select('*').order('name');
  if (!opts.includeArchived) query = query.is('archived_at', null);
  const { data, error } = await query;
  if (error) throw fromPgError(error);
  const rows = (data ?? []) as ProjectTypeRow[];
  const q = opts.q?.trim().toLowerCase();
  return q ? rows.filter((r) => r.name.toLowerCase().includes(q)) : rows;
}

const DUP_TYPE = 'A project type with that name already exists.';

export async function createProjectType(db: Db, workspaceId: string, name: string): Promise<ProjectTypeRow> {
  const res = await db.from('project_types').insert({ workspace_id: workspaceId, name }).select('*').single();
  return unwrap(res as { data: ProjectTypeRow | null; error: typeof res.error }, { duplicate: DUP_TYPE });
}

export async function renameProjectType(db: Db, id: string, name: string, expectedVersion: number): Promise<ProjectTypeRow> {
  const res = await db.from('project_types').update({ name }).eq('id', id).eq('row_version', expectedVersion).select('*').maybeSingle();
  return unwrapVersioned(res as { data: ProjectTypeRow | null; error: typeof res.error }, { duplicate: DUP_TYPE });
}

/**
 * Deletes an unused project type. A type that existing projects reference is archived instead,
 * so project history is never erased. Returns what happened.
 */
export async function deleteProjectType(db: Db, id: string): Promise<'deleted' | 'archived'> {
  const del = await db.from('project_types').delete().eq('id', id);
  if (!del.error) return 'deleted';
  if (del.error.code === '23503') {
    const res = await db.from('project_types').update({ archived_at: new Date().toISOString() }).eq('id', id).select('id').maybeSingle();
    unwrap(res);
    return 'archived';
  }
  throw fromPgError(del.error);
}

export async function restoreProjectType(db: Db, id: string): Promise<ProjectTypeRow> {
  const res = await db.from('project_types').update({ archived_at: null }).eq('id', id).select('*').maybeSingle();
  return unwrap(res as { data: ProjectTypeRow | null; error: typeof res.error }, { duplicate: DUP_TYPE });
}

// ───────── GST rates ─────────
export async function listGstRates(db: Db, opts: { activeOnly?: boolean } = {}): Promise<GstRateRow[]> {
  let query = db.from('gst_rates').select('*').order('rate_bps');
  if (opts.activeOnly) query = query.eq('is_active', true);
  const { data, error } = await query;
  if (error) throw fromPgError(error);
  return (data ?? []) as GstRateRow[];
}

export async function createGstRate(db: Db, workspaceId: string, rateBps: number, label: string): Promise<GstRateRow> {
  const res = await db.from('gst_rates').insert({ workspace_id: workspaceId, rate_bps: rateBps, label }).select('*').single();
  return unwrap(res as { data: GstRateRow | null; error: typeof res.error }, { duplicate: 'That GST percentage already exists.' });
}

export async function setGstRateActive(db: Db, id: string, active: boolean): Promise<GstRateRow> {
  const res = await db
    .from('gst_rates')
    .update(active ? { is_active: true } : { is_active: false, is_default: false })
    .eq('id', id)
    .select('*')
    .maybeSingle();
  return unwrap(res as { data: GstRateRow | null; error: typeof res.error });
}

export async function setDefaultGstRate(db: Db, id: string): Promise<void> {
  // Clear then set; the partial unique index guarantees at most one default at any instant.
  const clear = await db.from('gst_rates').update({ is_default: false }).eq('is_default', true);
  if (clear.error) throw fromPgError(clear.error);
  const res = await db.from('gst_rates').update({ is_default: true, is_active: true }).eq('id', id).select('id').maybeSingle();
  unwrap(res);
}

/** Historical records keep their own rate snapshot, so removing a configured rate is always safe. */
export async function deleteGstRate(db: Db, id: string): Promise<void> {
  const { error } = await db.from('gst_rates').delete().eq('id', id);
  if (error) throw fromPgError(error);
}

// ───────── user preferences ─────────
export async function getTheme(db: Db, userId: string): Promise<'dark' | 'light' | 'system'> {
  const { data } = await db.from('user_preferences').select('theme').eq('user_id', userId).maybeSingle();
  const t = (data as { theme?: string } | null)?.theme;
  return t === 'dark' || t === 'light' ? t : 'system';
}

export async function saveTheme(db: Db, userId: string, theme: 'dark' | 'light' | 'system'): Promise<void> {
  const { error } = await db.from('user_preferences').upsert({ user_id: userId, theme, updated_at: new Date().toISOString() });
  if (error) throw fromPgError(error);
}
