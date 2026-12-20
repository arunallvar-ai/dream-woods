import type { SupabaseClient } from '@supabase/supabase-js';
import { CONFLICT_MESSAGE, fromPgError, ServiceError } from './errors';

export type Db = SupabaseClient;

export const DEFAULT_PAGE_SIZE = 20;

export function pageRange(page: number, pageSize: number): [number, number] {
  const p = Number.isFinite(page) && page > 0 ? Math.floor(page) : 1;
  return [(p - 1) * pageSize, p * pageSize - 1];
}

/** Strip characters that have meaning inside a PostgREST filter expression or an ILIKE pattern. */
export function safeSearch(q: string | undefined | null): string {
  return (q ?? '').replace(/[%*_,()"'\\:;]/g, ' ').replace(/\s+/g, ' ').trim().slice(0, 80);
}

export function unwrap<T>(res: { data: T | null; error: { code?: string; message: string; details?: string | null } | null }, ctx?: { duplicate?: string }): T {
  if (res.error) throw fromPgError(res.error, ctx);
  if (res.data === null) throw new ServiceError('not_found', 'That record could not be found.');
  return res.data;
}

/** An optimistic-lock update returns no row when row_version no longer matches. */
export function unwrapVersioned<T>(res: { data: T | null; error: { code?: string; message: string; details?: string | null } | null }, ctx?: { duplicate?: string }): T {
  if (res.error) throw fromPgError(res.error, ctx);
  if (res.data === null) throw new ServiceError('conflict', CONFLICT_MESSAGE);
  return res.data;
}
