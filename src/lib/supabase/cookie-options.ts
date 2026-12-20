/**
 * Session-cookie attributes.
 *
 * `Secure` must follow the protocol the browser actually used, not just NODE_ENV:
 * a production build served over plain http (a local `next start`, CI) would otherwise
 * set Secure cookies that WebKit refuses to store on http://127.0.0.1, so sign-in
 * would silently never stick. Over https (Vercel) the cookie is always Secure.
 * When the protocol cannot be determined in production we fail safe to Secure.
 */
export function isHttpsRequest(input: { forwardedProto?: string | null; origin?: string | null; url?: string | null }): boolean {
  const forwarded = input.forwardedProto?.split(',')[0]?.trim().toLowerCase();
  if (forwarded) return forwarded === 'https';
  for (const candidate of [input.origin, input.url]) {
    if (!candidate) continue;
    try {
      return new URL(candidate).protocol === 'https:';
    } catch {
      // not a URL — try the next candidate
    }
  }
  return process.env.NODE_ENV === 'production';
}

export function sessionCookieOptions(secure: boolean) {
  return { httpOnly: true, sameSite: 'lax' as const, secure };
}
