'use server';
import { z } from 'zod';
import { fail, ok, parseInput, refreshApp, runAction } from '@/lib/actions/run';
import { incomeSchema, voidSchema, type ActionResult } from '@/lib/validations/schemas';
import { createIncome, updateIncome, voidTransaction } from '@/services/transactions';

const envelope = z.object({ id: z.guid(), version: z.number().int().positive() });

export async function createIncomeAction(input: unknown): Promise<ActionResult<{ id: string }>> {
  return runAction(async (ctx) => {
    const p = parseInput(incomeSchema, input);
    if (!p.ok) return p.result;
    const row = await createIncome(ctx.db, ctx.workspaceId, p.data);
    refreshApp();
    return ok({ id: row.id }, 'Payment recorded');
  });
}

export async function updateIncomeAction(input: unknown, env: unknown): Promise<ActionResult<{ id: string }>> {
  return runAction(async (ctx) => {
    const e = envelope.safeParse(env);
    if (!e.success) return fail('Invalid request.');
    const p = parseInput(incomeSchema, input);
    if (!p.ok) return p.result;
    const row = await updateIncome(ctx.db, e.data.id, p.data, e.data.version);
    refreshApp();
    return ok({ id: row.id }, 'Payment updated');
  });
}

export async function voidTransactionAction(input: unknown): Promise<ActionResult> {
  return runAction(async (ctx) => {
    const p = parseInput(voidSchema, input);
    if (!p.ok) return p.result;
    await voidTransaction(ctx.db, p.data.id, ctx.userId, p.data.reason);
    refreshApp();
    return ok(undefined, 'Entry reversed');
  });
}
