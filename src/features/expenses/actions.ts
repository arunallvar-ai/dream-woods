'use server';
import { z } from 'zod';
import { fail, ok, parseInput, refreshApp, runAction } from '@/lib/actions/run';
import { expenseSchema, type ActionResult } from '@/lib/validations/schemas';
import { getProjectRow } from '@/services/projects';
import { createExpense, updateExpense } from '@/services/transactions';

const envelope = z.object({ id: z.guid(), version: z.number().int().positive() });

export async function createExpenseAction(input: unknown): Promise<ActionResult<{ id: string }>> {
  return runAction(async (ctx) => {
    const p = parseInput(expenseSchema, input);
    if (!p.ok) return p.result;
    const project = await getProjectRow(ctx.db, p.data.projectId);
    if (!project) return fail('Project not found.');
    const row = await createExpense(ctx.db, ctx.workspaceId, project.client_id, p.data);
    refreshApp();
    return ok({ id: row.id }, 'Expense recorded');
  });
}

export async function updateExpenseAction(input: unknown, env: unknown): Promise<ActionResult<{ id: string }>> {
  return runAction(async (ctx) => {
    const e = envelope.safeParse(env);
    if (!e.success) return fail('Invalid request.');
    const p = parseInput(expenseSchema, input);
    if (!p.ok) return p.result;
    const row = await updateExpense(ctx.db, e.data.id, p.data, e.data.version);
    refreshApp();
    return ok({ id: row.id }, 'Expense updated');
  });
}
