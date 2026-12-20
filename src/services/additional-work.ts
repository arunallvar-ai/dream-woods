import type { AdditionalWorkFormValues } from '@/lib/validations/schemas';
import type { AdditionalWorkRow } from '@/types/db';
import { unwrap, unwrapVersioned, type Db } from './db';
import { fromPgError, isUniqueViolation } from './errors';

export async function listAdditionalWork(db: Db, projectId: string): Promise<AdditionalWorkRow[]> {
  const { data, error } = await db
    .from('additional_work')
    .select('*')
    .eq('project_id', projectId)
    .is('deleted_at', null)
    .order('created_at', { ascending: true });
  if (error) throw fromPgError(error);
  return (data ?? []) as AdditionalWorkRow[];
}

export async function createAdditionalWork(db: Db, workspaceId: string, projectId: string, v: AdditionalWorkFormValues): Promise<AdditionalWorkRow> {
  const row = {
    workspace_id: workspaceId,
    project_id: projectId,
    description: v.description,
    base_paise: v.amount,
    gst_enabled: v.gstEnabled,
    gst_rate_bps: v.gstRateBps,
    request_id: v.requestId ?? null,
  };
  const res = await db.from('additional_work').insert(row).select('*').single();
  if (isUniqueViolation(res.error) && v.requestId) {
    const existing = await db.from('additional_work').select('*').eq('workspace_id', workspaceId).eq('request_id', v.requestId).maybeSingle();
    if (existing.data) return existing.data as AdditionalWorkRow;
  }
  return unwrap(res as { data: AdditionalWorkRow | null; error: typeof res.error });
}

export async function updateAdditionalWork(db: Db, id: string, v: AdditionalWorkFormValues, expectedVersion: number): Promise<AdditionalWorkRow> {
  const res = await db
    .from('additional_work')
    .update({ description: v.description, base_paise: v.amount, gst_enabled: v.gstEnabled, gst_rate_bps: v.gstRateBps })
    .eq('id', id)
    .is('deleted_at', null)
    .eq('row_version', expectedVersion)
    .select('*')
    .maybeSingle();
  return unwrapVersioned(res as { data: AdditionalWorkRow | null; error: typeof res.error });
}

/** Soft delete: the row stays for the audit trail but no longer counts towards the project value. */
export async function deleteAdditionalWork(db: Db, id: string, userId: string): Promise<void> {
  const res = await db
    .from('additional_work')
    .update({ deleted_at: new Date().toISOString(), deleted_by: userId })
    .eq('id', id)
    .is('deleted_at', null)
    .select('id')
    .maybeSingle();
  unwrap(res);
}
