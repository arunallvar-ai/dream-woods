'use server';
import { headers } from 'next/headers';
import { redirect } from 'next/navigation';
import { createSupabaseServerClient } from '@/lib/supabase/server';
import { safeNext } from '@/lib/auth/safe-next';
import { siteOrigin } from '@/lib/auth/site-origin';
import { emailLinkSchema, loginSchema, signInCodeSchema, type ActionResult } from '@/lib/validations/schemas';

function fieldErrorsOf(issues: { path: PropertyKey[]; message: string }[]) {
  const fieldErrors: Record<string, string> = {};
  for (const i of issues) fieldErrors[String(i.path[0])] ??= i.message;
  return fieldErrors;
}

export async function signInAction(input: unknown, next?: string): Promise<ActionResult> {
  const parsed = loginSchema.safeParse(input);
  if (!parsed.success) {
    return { ok: false, error: 'Please correct the highlighted fields.', fieldErrors: fieldErrorsOf(parsed.error.issues) };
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

/** GoTrue codes meaning "no such user" — reported as success so the form cannot be used to probe for accounts. */
const UNKNOWN_USER_CODES = new Set(['otp_disabled', 'signup_disabled', 'user_not_found', 'email_not_found']);

/** Emails a one-time sign-in link / code. Accounts are never created from here (signup is closed). */
export async function requestSignInLinkAction(input: unknown, next?: string): Promise<ActionResult> {
  const parsed = emailLinkSchema.safeParse(input);
  if (!parsed.success) {
    return { ok: false, error: 'Please correct the highlighted fields.', fieldErrors: fieldErrorsOf(parsed.error.issues) };
  }
  const db = await createSupabaseServerClient();
  const origin = siteOrigin(await headers());
  const target = safeNext(next);
  const { error } = await db.auth.signInWithOtp({
    email: parsed.data.email,
    options: {
      shouldCreateUser: false,
      emailRedirectTo: origin ? `${origin}/auth/callback?next=${encodeURIComponent(target)}` : undefined,
    },
  });
  if (error && !UNKNOWN_USER_CODES.has(error.code ?? '')) {
    if (error.status === 429) return { ok: false, error: 'Too many requests. Please wait a minute before asking for another email.' };
    console.error('[auth] sign-in email failed:', error.code ?? error.status, error.message);
    return { ok: false, error: 'We could not send the email right now. Please try again, or sign in with a password.' };
  }
  return { ok: true, message: 'If that email has an account, a sign-in link is on its way.' };
}

/** Signs in with the numeric code from the email (works on a different device than the one that asked for it). */
export async function verifySignInCodeAction(input: unknown, next?: string): Promise<ActionResult> {
  const parsed = signInCodeSchema.safeParse(input);
  if (!parsed.success) {
    return { ok: false, error: 'Please correct the highlighted fields.', fieldErrors: fieldErrorsOf(parsed.error.issues) };
  }
  const db = await createSupabaseServerClient();
  const { error } = await db.auth.verifyOtp({ email: parsed.data.email, token: parsed.data.code, type: 'email' });
  if (error) {
    const rateLimited = error.status === 429;
    return { ok: false, error: rateLimited ? 'Too many attempts. Please wait a moment and try again.' : 'That code is incorrect or has expired. Request a new one.' };
  }
  redirect(safeNext(next));
}

export async function signOutAction(): Promise<void> {
  const db = await createSupabaseServerClient();
  await db.auth.signOut();
  redirect('/login');
}
