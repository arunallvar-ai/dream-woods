import { execFileSync } from 'node:child_process';
import path from 'node:path';
import { SERVICE_KEY } from '../helpers/stack';

const root = path.resolve(import.meta.dirname, '..', '..');
const gateway = process.env.TEST_SUPABASE_URL ?? 'http://127.0.0.1:54321';

async function stackIsUp(): Promise<boolean> {
  try {
    const res = await fetch(`${gateway}/auth/v1/health`, { signal: AbortSignal.timeout(2000) });
    return res.ok;
  } catch {
    return false;
  }
}

export default async function setup() {
  if (!(await stackIsUp())) {
    if (process.env.TEST_SUPABASE_URL) throw new Error(`Test Supabase stack at ${gateway} is not reachable`);
    execFileSync('bash', [path.join(root, 'scripts/local-stack/start.sh')], { stdio: 'inherit', timeout: 240_000 });
  }
  // Always start from a clean, freshly-migrated database (refuses non-local databases).
  execFileSync('node', [path.join(root, 'scripts/db-migrate.mjs'), '--reset'], {
    stdio: 'inherit',
    env: { ...process.env, DATABASE_URL: process.env.TEST_DATABASE_URL ?? 'postgres://postgres@127.0.0.1:54322/postgres' },
  });

  // PostgREST reloads its schema cache asynchronously after NOTIFY — wait until the new API is served.
  const deadline = Date.now() + 20_000;
  while (Date.now() < deadline) {
    try {
      const res = await fetch(`${gateway}/rest/v1/`, { headers: { apikey: SERVICE_KEY, authorization: `Bearer ${SERVICE_KEY}` } });
      const spec = (await res.json()) as { paths?: Record<string, unknown> };
      if (spec.paths?.['/rpc/bootstrap_workspace'] && spec.paths['/project_financials']) return;
    } catch {
      /* retry */
    }
    await new Promise((r) => setTimeout(r, 250));
  }
  throw new Error('PostgREST did not expose the migrated schema in time');
}
