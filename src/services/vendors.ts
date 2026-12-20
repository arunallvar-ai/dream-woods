import type { VendorFormValues } from '@/lib/validations/schemas';
import type { VendorRow } from '@/types/db';
import { DEFAULT_PAGE_SIZE, pageRange, safeSearch, unwrap, unwrapVersioned, type Db } from './db';
import { fromPgError } from './errors';

export interface ListVendorsOptions {
  q?: string;
  category?: string;
  includeArchived?: boolean;
  page?: number;
  pageSize?: number;
}

export async function listVendors(db: Db, opts: ListVendorsOptions = {}): Promise<{ rows: VendorRow[]; total: number }> {
  const pageSize = opts.pageSize ?? DEFAULT_PAGE_SIZE;
  const [from, to] = pageRange(opts.page ?? 1, pageSize);
  let query = db.from('vendors').select('*', { count: 'exact' }).order('name').range(from, to);
  if (!opts.includeArchived) query = query.is('archived_at', null);
  if (opts.category) query = query.eq('category', opts.category);
  const q = safeSearch(opts.q);
  if (q) query = query.or(`name.ilike.*${q}*,contact_number.ilike.*${q}*,address.ilike.*${q}*`);
  const { data, error, count } = await query;
  if (error) throw fromPgError(error);
  return { rows: (data ?? []) as VendorRow[], total: count ?? 0 };
}

export async function listVendorOptions(db: Db): Promise<Pick<VendorRow, 'id' | 'name' | 'category'>[]> {
  const { data, error } = await db.from('vendors').select('id, name, category').is('archived_at', null).order('name').limit(1000);
  if (error) throw fromPgError(error);
  return data ?? [];
}

export async function getVendor(db: Db, id: string): Promise<VendorRow | null> {
  const { data, error } = await db.from('vendors').select('*').eq('id', id).maybeSingle();
  if (error) throw fromPgError(error);
  return (data as VendorRow | null) ?? null;
}

export async function createVendor(db: Db, workspaceId: string, v: VendorFormValues): Promise<VendorRow> {
  const res = await db
    .from('vendors')
    .insert({ workspace_id: workspaceId, name: v.name, contact_number: v.contactNumber, category: v.category, address: v.address })
    .select('*')
    .single();
  return unwrap(res as { data: VendorRow | null; error: typeof res.error });
}

export async function updateVendor(db: Db, id: string, v: VendorFormValues, expectedVersion: number): Promise<VendorRow> {
  const res = await db
    .from('vendors')
    .update({ name: v.name, contact_number: v.contactNumber, category: v.category, address: v.address })
    .eq('id', id)
    .eq('row_version', expectedVersion)
    .select('*')
    .maybeSingle();
  return unwrapVersioned(res as { data: VendorRow | null; error: typeof res.error });
}

export async function setVendorArchived(db: Db, id: string, archived: boolean): Promise<VendorRow> {
  const res = await db
    .from('vendors')
    .update({ archived_at: archived ? new Date().toISOString() : null })
    .eq('id', id)
    .select('*')
    .maybeSingle();
  return unwrap(res as { data: VendorRow | null; error: typeof res.error });
}

/** Succeeds only if no expense references the vendor (FK RESTRICT) — historical transactions are never orphaned. */
export async function deleteVendor(db: Db, id: string): Promise<void> {
  const { error } = await db.from('vendors').delete().eq('id', id);
  if (error) throw fromPgError(error);
}
