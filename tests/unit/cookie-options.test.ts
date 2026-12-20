import { afterEach, describe, expect, it, vi } from 'vitest';
import { isHttpsRequest, sessionCookieOptions } from '@/lib/supabase/cookie-options';

afterEach(() => vi.unstubAllEnvs());

describe('isHttpsRequest', () => {
  it('trusts x-forwarded-proto first', () => {
    expect(isHttpsRequest({ forwardedProto: 'https' })).toBe(true);
    expect(isHttpsRequest({ forwardedProto: 'https,http' })).toBe(true);
    expect(isHttpsRequest({ forwardedProto: 'http', origin: 'https://x.test' })).toBe(false);
  });
  it('falls back to the origin / url protocol', () => {
    expect(isHttpsRequest({ origin: 'http://127.0.0.1:3000' })).toBe(false);
    expect(isHttpsRequest({ url: 'https://dream.example/login' })).toBe(true);
  });
  it('fails safe to Secure in production when the protocol is unknown', () => {
    vi.stubEnv('NODE_ENV', 'production');
    expect(isHttpsRequest({})).toBe(true);
    vi.stubEnv('NODE_ENV', 'development');
    expect(isHttpsRequest({})).toBe(false);
  });
  it('always keeps cookies httpOnly + lax', () => {
    expect(sessionCookieOptions(false)).toEqual({ httpOnly: true, sameSite: 'lax', secure: false });
    expect(sessionCookieOptions(true).secure).toBe(true);
  });
});
