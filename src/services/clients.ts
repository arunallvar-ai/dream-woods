import type { ClientFormValues } from '@/lib/validations/schemas';
import type { ClientListItem, ClientRow } from '@/types/db';
import { DEFAULT_PAGE_SIZE, pageRange, safeSearch, unwrap, unwrapVersioned, type Db } from './db';
import { fromPgError, isUniqueViolation } from './errors';

export interface ListClientsOptions {
  q?: string;
  includeArchived?: boolean;
  page?: number;
  pageSize?: number;
}

export async function listClients(db: Db, opts: ListClientsOptions = {}): Promise<{ rows: ClientListItem[]; total: number }> {
  const pageSize = opts.pageSize ?? DEFAULT_PAGE_SIZE;
  const [from, to] = pageRange(opts.page ?? 1, pageSize);
  let query = db.from('clients').select('*, projects(count)', { count: 'exact' }).order('name', { ascending: true }).range(from, to);
  if (!opts.includeArchived) query = query.is('archived_at', null);
  const q = safeSearch(opts.q);
  if (q) query = query.or(`name.ilike.*${q}*,contact_number.ilike.*${q}*,manual_location.ilike.*${q}*`);
  const { data, error, count } = await query;
  if (error) throw fromPgError(error);
  return { rows: (data ?? []) as ClientListItem[], total: count ?? 0 };
}

/** Lightweight list for dropdowns. */
export async function listClientOptions(db: Db): Promise<Pick<ClientRow, 'id' | 'name'>[]> {
  const { data, error } = await db.from('clients').select('id, name').is('archived_at', null).order('name').limit(1000);
  if (error) throw fromPgError(error);
  return data ?? [];
}

export async function getClient(db: Db, id: string): Promise<ClientRow | null> {
  const { data, error } = await db.from('clients').select('*').eq('id', id).maybeSingle();
  if (error) throw fromPgError(error);
  return (data as ClientRow | null) ?? null;
}

export async function createClient(db: Db, workspaceId: string, v: ClientFormValues): Promise<ClientRow> {
  const row = {
    workspace_id: workspaceId,
    name: v.name,
    maps_url: v.mapsUrl,
    manual_location: v.manualLocation,
    contact_number: v.contactNumber,
    request_id: v.requestId ?? null,
  };
  const res = await db.from('clients').insert(row).select('*').single();
  if (isUniqueViolation(res.error) && v.requestId) {
    // Double submit of the same form: return the record that the first request created.
    const existing = await db.from('clients').select('*').eq('workspace_id', workspaceId).eq('request_id', v.requestId).maybeSingle();
    if (existing.data) return existing.data as ClientRow;
  }
  return unwrap(res as { data: ClientRow | null; error: typeof res.error });
}

export async function updateClient(db: Db, id: string, v: ClientFormValues, expectedVersion: number): Promise<ClientRow> {
  const res = await db
    .from('clients')
    .update({ name: v.name, maps_url: v.mapsUrl, manual_location: v.manualLocation, contact_number: v.contactNumber })
    .eq('id', id)
    .eq('row_version', expectedVersion)
    .select('*')
    .maybeSingle();
  return unwrapVersioned(res as { data: ClientRow | null; error: typeof res.error });
}

export async function setClientArchived(db: Db, id: string, archived: boolean): Promise<ClientRow> {
  const res = await db
    .from('clients')
    .update({ archived_at: archived ? new Date().toISOString() : null })
    .eq('id', id)
    .select('*')
    .maybeSingle();
  return unwrap(res as { data: ClientRow | null; error: typeof res.error });
}

/** Deletes a client only if no project references it (foreign key RESTRICT); otherwise archive instead. */
export async function deleteClient(db: Db, id: string): Promise<void> {
  const { error } = await db.from('clients').delete().eq('id', id);
  if (error) throw fromPgError(error);
}
