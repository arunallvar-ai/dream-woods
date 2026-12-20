import { execFileSync } from 'node:child_process';

/** The e2e suite talks to the real local stack (Postgres + Auth + REST). Start it if it is down. */
export default async function globalSetup() {
  const url = process.env.TEST_SUPABASE_URL ?? 'http://127.0.0.1:54321';
  const up = await fetch(`${url}/auth/v1/health`).then((r) => r.ok).catch(() => false);
  if (!up) {
    execFileSync('bash', ['scripts/local-stack/start.sh'], { stdio: 'inherit' });
    execFileSync('node', ['scripts/db-migrate.mjs'], { stdio: 'inherit' });
  }
}
