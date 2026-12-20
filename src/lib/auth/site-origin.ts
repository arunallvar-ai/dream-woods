/** The origin the browser used (for the `emailRedirectTo` link in sign-in emails). */
export function siteOrigin(h: { get(name: string): string | null }): string | null {
  const origin = h.get('origin');
  if (origin && /^https?:\/\/[^/\s]+$/.test(origin)) return origin;
  const host = h.get('x-forwarded-host') ?? h.get('host');
  if (!host || !/^[\w.-]+(:\d+)?$/.test(host)) return null;
  const proto = h.get('x-forwarded-proto')?.split(',')[0]?.trim() || (/^(localhost|127\.0\.0\.1)(:|$)/.test(host) ? 'http' : 'https');
  return proto === 'http' || proto === 'https' ? `${proto}://${host}` : null;
}
