'use server';
import { z } from 'zod';
import { fail, ok, parseInput, refreshApp, runAction } from '@/lib/actions/run';
import { vendorSchema, type ActionResult } from '@/lib/validations/schemas';
import { createVendor, deleteVendor, setVendorArchived, updateVendor } from '@/services/vendors';

const envelope = z.object({ id: z.guid(), version: z.number().int().positive() });

export async function createVendorAction(input: unknown): Promise<ActionResult<{ id: string }>> {
  return runAction(async (ctx) => {
    const p = parseInput(vendorSchema(), input);
    if (!p.ok) return p.result;
    const row = await createVendor(ctx.db, ctx.workspaceId, p.data);
    refreshApp();
    return ok({ id: row.id }, 'Vendor added');
  });
}

export async function updateVendorAction(input: unknown, env: unknown): Promise<ActionResult<{ id: string }>> {
  return runAction(async (ctx) => {
    const e = envelope.safeParse(env);
    if (!e.success) return fail('Invalid request.');
    const p = parseInput(vendorSchema(), input);
    if (!p.ok) return p.result;
    const row = await updateVendor(ctx.db, e.data.id, p.data, e.data.version);
    refreshApp();
    return ok({ id: row.id }, 'Vendor updated');
  });
}

export async function archiveVendorAction(id: string, archived: boolean): Promise<ActionResult> {
  return runAction(async (ctx) => {
    const e = z.guid().safeParse(id);
    if (!e.success) return fail('Invalid request.');
    await setVendorArchived(ctx.db, e.data, archived);
    refreshApp();
    return ok(undefined, archived ? 'Vendor archived' : 'Vendor restored');
  });
}

export async function deleteVendorAction(id: string): Promise<ActionResult> {
  return runAction(async (ctx) => {
    const e = z.guid().safeParse(id);
    if (!e.success) return fail('Invalid request.');
    await deleteVendor(ctx.db, e.data);
    refreshApp();
    return ok(undefined, 'Vendor deleted');
  });
}
