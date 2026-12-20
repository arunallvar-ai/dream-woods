import 'server-only';
import { revalidatePath } from 'next/cache';
import { z } from 'zod';
import { requireContext, type AppContext } from '@/lib/auth/context';
import type { ActionResult } from '@/lib/validations/schemas';
import { ServiceError } from '@/services/errors';

export function ok<T = undefined>(data?: T, message?: string): ActionResult<T> {
  return { ok: true, data, message };
}
export function fail(error: string, fieldErrors?: Record<string, string>): ActionResult<never> {
  return { ok: false, error, fieldErrors };
}

/** Validate untrusted input (it came from the network) against a Zod schema. */
export function parseInput<S extends z.ZodType>(schema: S, input: unknown): { ok: true; data: z.output<S> } | { ok: false; result: ActionResult<never> } {
  const r = schema.safeParse(input);
  if (r.success) return { ok: true, data: r.data };
  const fieldErrors: Record<string, string> = {};
  for (const issue of r.error.issues) {
    const key = issue.path.join('.') || '_';
    if (!(key in fieldErrors)) fieldErrors[key] = issue.message;
  }
  return { ok: false, result: fail('Please correct the highlighted fields.', fieldErrors) };
}

/**
 * Runs a server action: authenticates, executes the handler as the signed-in user, and converts
 * expected failures into a typed result. Redirect/not-found control-flow errors are re-thrown.
 */
export async function runAction<T>(handler: (ctx: AppContext) => Promise<ActionResult<T>>): Promise<ActionResult<T>> {
  const ctx = await requireContext();
  try {
    return await handler(ctx);
  } catch (e) {
    if (e instanceof ServiceError) return fail(e.message);
    // Next.js control-flow errors (redirect, notFound) must propagate.
    if (typeof e === 'object' && e !== null && 'digest' in e) throw e;
    console.error('[action] unexpected error', e);
    return fail('Something went wrong. Nothing was saved — please try again.');
  }
}

export function refreshApp() {
  revalidatePath('/', 'layout');
}
