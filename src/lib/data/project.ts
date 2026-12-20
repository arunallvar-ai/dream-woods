import 'server-only';
import { cache } from 'react';
import { notFound } from 'next/navigation';
import { requireContext } from '@/lib/auth/context';
import { getClient } from '@/services/clients';
import { getProjectFinancials, getProjectRow } from '@/services/projects';

const GUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

/** Loads the project (derived financials + base row + client) once per request; 404s when missing or not visible. */
export const loadProject = cache(async (projectId: string) => {
  if (!GUID.test(projectId)) notFound();
  const ctx = await requireContext();
  const [financials, row] = await Promise.all([getProjectFinancials(ctx.db, projectId), getProjectRow(ctx.db, projectId)]);
  if (!financials || !row) notFound();
  const client = await getClient(ctx.db, row.client_id);
  if (!client) notFound();
  return { ctx, financials, row, client };
});
