import { createHmac, randomUUID } from 'node:crypto';
import { createClient, type SupabaseClient } from '@supabase/supabase-js';

/** Connection details of the local Supabase-compatible stack (scripts/local-stack). Test-only secrets. */
export const STACK = {
  url: process.env.TEST_SUPABASE_URL ?? 'http://127.0.0.1:54321',
  jwtSecret: process.env.LOCAL_JWT_SECRET ?? 'dream-woods-local-only-jwt-secret-0123456789',
  databaseUrl: process.env.TEST_DATABASE_URL ?? 'postgres://postgres@127.0.0.1:54322/postgres',
};

function signJwt(role: 'anon' | 'service_role'): string {
  const b64 = (o: object) => Buffer.from(JSON.stringify(o)).toString('base64url');
  const h = b64({ alg: 'HS256', typ: 'JWT' });
  const p = b64({ iss: 'dream-woods-local', role, iat: 1700000000, exp: 4102444800 });
  const s = createHmac('sha256', STACK.jwtSecret).update(`${h}.${p}`).digest('base64url');
  return `${h}.${p}.${s}`;
}

export const ANON_KEY = process.env.TEST_SUPABASE_ANON_KEY ?? signJwt('anon');
export const SERVICE_KEY = process.env.TEST_SUPABASE_SERVICE_KEY ?? signJwt('service_role');

const opts = { auth: { persistSession: false, autoRefreshToken: false } };

export const anonClient = (): SupabaseClient => createClient(STACK.url, ANON_KEY, opts);
export const adminClient = (): SupabaseClient => createClient(STACK.url, SERVICE_KEY, opts);

export interface TestTenant {
  userId: string;
  email: string;
  password: string;
  workspaceId: string;
  db: SupabaseClient; // signed-in as the user — RLS applies
}

/** Creates a confirmed auth user, a workspace owned by them, and returns a signed-in client. */
export async function createTenant(label: string): Promise<TestTenant> {
  const admin = adminClient();
  const email = `${label}-${randomUUID().slice(0, 8)}@dreamwoods.test`;
  const password = `Pw-${randomUUID()}`;
  const created = await admin.auth.admin.createUser({ email, password, email_confirm: true, user_metadata: { full_name: `${label} user` } });
  if (created.error || !created.data.user) throw new Error(`createUser failed: ${created.error?.message}`);
  const userId = created.data.user.id;
  const ws = await admin.rpc('bootstrap_workspace', { p_name: `${label} workspace`, p_owner: userId });
  if (ws.error) throw new Error(`bootstrap_workspace failed: ${ws.error.message}`);
  const db = anonClient();
  const signIn = await db.auth.signInWithPassword({ email, password });
  if (signIn.error) throw new Error(`sign in failed: ${signIn.error.message}`);
  return { userId, email, password, workspaceId: ws.data as string, db };
}

export const uuid = () => randomUUID();
export const rupees = (n: number) => Math.round(n * 100);
