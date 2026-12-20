import 'server-only';
import { createServerClient } from '@supabase/ssr';
import { cookies, headers } from 'next/headers';
import { supabasePublicEnv } from './env';
import { isHttpsRequest, sessionCookieOptions } from './cookie-options';

/** Supabase client bound to the current request's session cookies. RLS applies as the signed-in user. */
export async function createSupabaseServerClient(opts: { requestUrl?: string } = {}) {
  const cookieStore = await cookies();
  const requestHeaders = await headers();
  const secure = isHttpsRequest({ forwardedProto: requestHeaders.get('x-forwarded-proto'), origin: requestHeaders.get('origin') ?? requestHeaders.get('referer'), url: opts.requestUrl });
  const { url, anonKey } = supabasePublicEnv();
  return createServerClient(url, anonKey, {
    cookies: {
      getAll: () => cookieStore.getAll(),
      setAll: (list) => {
        try {
          for (const { name, value, options } of list) {
            cookieStore.set(name, value, { ...options, ...sessionCookieOptions(secure) });
          }
        } catch {
          // Called from a Server Component: cookies can't be written there. The proxy refreshes sessions.
        }
      },
    },
  });
}
