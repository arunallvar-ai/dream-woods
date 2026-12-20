import { NextResponse, type NextRequest } from 'next/server';
import { createSupabaseServerClient } from '@/lib/supabase/server';
import { safeNext } from '@/lib/auth/safe-next';

/**
 * Landing point of the emailed sign-in link.
 *  - `?code=`                       PKCE link (must be opened in the browser that asked for it)
 *  - `?token_hash=…&type=magiclink` token-hash link (works on any device; see docs/DEPLOYMENT.md)
 */
export async function GET(request: NextRequest) {
  const params = request.nextUrl.searchParams;
  const next = safeNext(params.get('next'));
  const db = await createSupabaseServerClient({ requestUrl: request.url });

  const code = params.get('code');
  const tokenHash = params.get('token_hash');
  const type = params.get('type');

  let failed = true;
  if (code) {
    failed = Boolean((await db.auth.exchangeCodeForSession(code)).error);
  } else if (tokenHash && (type === 'magiclink' || type === 'email')) {
    failed = Boolean((await db.auth.verifyOtp({ token_hash: tokenHash, type })).error);
  }

  const dest = failed ? new URL('/login?error=link', request.url) : new URL(next, request.url);
  return NextResponse.redirect(dest);
}
