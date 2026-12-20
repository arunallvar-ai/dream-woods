'use server';
import { z } from 'zod';
import { fail, ok, parseInput, refreshApp, runAction } from '@/lib/actions/run';
import { clientSchema, type ActionResult } from '@/lib/validations/schemas';
import { createClient, deleteClient, setClientArchived, updateClient } from '@/services/clients';

export async function createClientAction(input: unknown): Promise<ActionResult<{ id: string }>> {
  return runAction(async (ctx) => {
    const p = parseInput(clientSchema({ requireContact: ctx.settings.require_client_contact }), input);
    if (!p.ok) return p.result;
    const row = await createClient(ctx.db, ctx.workspaceId, p.data);
    refreshApp();
    return ok({ id: row.id }, 'Client added');
  });
}

const editEnvelope = z.object({ id: z.guid(), version: z.number().int().positive() });

export async function updateClientAction(input: unknown, envelope: unknown): Promise<ActionResult<{ id: string }>> {
  return runAction(async (ctx) => {
    const e = editEnvelope.safeParse(envelope);
    if (!e.success) return fail('Invalid request.');
    const p = parseInput(clientSchema({ requireContact: ctx.settings.require_client_contact }), input);
    if (!p.ok) return p.result;
    const row = await updateClient(ctx.db, e.data.id, p.data, e.data.version);
    refreshApp();
    return ok({ id: row.id }, 'Client updated');
  });
}

const idOnly = z.object({ id: z.guid() });

export async function archiveClientAction(id: string, archived: boolean): Promise<ActionResult> {
  return runAction(async (ctx) => {
    const e = idOnly.safeParse({ id });
    if (!e.success) return fail('Invalid request.');
    await setClientArchived(ctx.db, e.data.id, archived);
    refreshApp();
    return ok(undefined, archived ? 'Client archived' : 'Client restored');
  });
}

export async function deleteClientAction(id: string): Promise<ActionResult> {
  return runAction(async (ctx) => {
    const e = idOnly.safeParse({ id });
    if (!e.success) return fail('Invalid request.');
    await deleteClient(ctx.db, e.data.id);
    refreshApp();
    return ok(undefined, 'Client deleted');
  });
}
