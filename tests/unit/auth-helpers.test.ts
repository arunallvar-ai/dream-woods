import { describe, expect, it } from 'vitest';
import { safeNext } from '@/lib/auth/safe-next';
import { siteOrigin } from '@/lib/auth/site-origin';
import { emailLinkSchema, signInCodeSchema } from '@/lib/validations/schemas';

const headers = (o: Record<string, string>) => ({ get: (n: string) => o[n.toLowerCase()] ?? null });

describe('safeNext', () => {
  it('keeps same-origin paths', () => {
    expect(safeNext('/reports?from=2026-04-01')).toBe('/reports?from=2026-04-01');
    expect(safeNext('/dashboard/projects/abc')).toBe('/dashboard/projects/abc');
  });
  it.each([null, undefined, '', 'dashboard', '//evil.example', 'https://evil.example', '/\\evil', '/login', '/auth/callback', 42])(
    'rejects %s',
    (v) => expect(safeNext(v)).toBe('/dashboard'),
  );
});

describe('siteOrigin', () => {
  it('prefers the Origin header', () => expect(siteOrigin(headers({ origin: 'https://dream.example' }))).toBe('https://dream.example'));
  it('builds from host + forwarded proto', () =>
    expect(siteOrigin(headers({ host: 'dream.example', 'x-forwarded-proto': 'https' }))).toBe('https://dream.example'));
  it('assumes http only for localhost', () => {
    expect(siteOrigin(headers({ host: 'localhost:3000' }))).toBe('http://localhost:3000');
    expect(siteOrigin(headers({ host: 'dream.example' }))).toBe('https://dream.example');
  });
  it('refuses malformed values', () => {
    expect(siteOrigin(headers({ origin: 'javascript:alert(1)', host: 'bad host/x' }))).toBeNull();
    expect(siteOrigin(headers({}))).toBeNull();
  });
});

describe('email sign-in schemas', () => {
  it('requires a valid email', () => {
    expect(emailLinkSchema.safeParse({ email: '' }).success).toBe(false);
    expect(emailLinkSchema.safeParse({ email: 'nope' }).success).toBe(false);
    expect(emailLinkSchema.safeParse({ email: ' a@b.co ' })).toMatchObject({ success: true, data: { email: 'a@b.co' } });
  });
  it('accepts only a numeric 6–10 digit code', () => {
    const ok = (code: string) => signInCodeSchema.safeParse({ email: 'a@b.co', code }).success;
    expect(ok('123456')).toBe(true);
    expect(ok(' 12345678 ')).toBe(true);
    expect(ok('12345')).toBe(false);
    expect(ok('12345a')).toBe(false);
    expect(ok('12345678901')).toBe(false);
  });
});
