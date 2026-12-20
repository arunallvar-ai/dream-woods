'use server';
import { redirect } from 'next/navigation';
import { createSupabaseServerClient } from '@/lib/supabase/server';
import { loginSchema, type ActionResult } from '@/lib/validations/schemas';

function safeNext(next: unknown): string {
  // Only same-origin absolute paths — never an open redirect.
  if (typeof next === 'string' && /^\/(?!\/)[\w\-./?=&%]*$/.test(next) && !next.startsWith('/login')) return next;
  return '/dashboard';
}

export async function signInAction(input: unknown, next?: string): Promise<ActionResult> {
  const parsed = loginSchema.safeParse(input);
  if (!parsed.success) {
    const fieldErrors: Record<string, string> = {};
    for (const i of parsed.error.issues) fieldErrors[String(i.path[0])] ??= i.message;
    return { ok: false, error: 'Please correct the highlighted fields.', fieldErrors };
  }
  const db = await createSupabaseServerClient();
  const { error } = await db.auth.signInWithPassword({ email: parsed.data.email, password: parsed.data.password });
  if (error) {
    // Deliberately generic: do not reveal whether the email exists.
    const rateLimited = error.status === 429;
    return { ok: false, error: rateLimited ? 'Too many attempts. Please wait a moment and try again.' : 'Incorrect email or password.' };
  }
  redirect(safeNext(next));
}

export async function signOutAction(): Promise<void> {
  const db = await createSupabaseServerClient();
  await db.auth.signOut();
  redirect('/login');
}
