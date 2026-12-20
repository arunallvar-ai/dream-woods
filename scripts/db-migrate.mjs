#!/usr/bin/env node
/**
 * Applies supabase/migrations/*.sql in order to the database in DATABASE_URL, recording each one in
 * supabase_migrations.schema_migrations (the same table the Supabase CLI uses, so both tools agree).
 *
 *   pnpm db:migrate            apply pending migrations
 *   pnpm db:reset:local        DROP everything in `public` and re-apply (local stack only — refuses other hosts)
 *
 * For a hosted Supabase project the recommended path is `supabase link` + `supabase db push`.
 */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import pg from 'pg';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const dir = path.join(root, 'supabase', 'migrations');
const url = process.env.DATABASE_URL || 'postgres://postgres@127.0.0.1:54322/postgres';
const reset = process.argv.includes('--reset');

const host = new URL(url).hostname;
if (reset && !['127.0.0.1', 'localhost', '::1'].includes(host)) {
  console.error(`Refusing to --reset a non-local database (${host}).`);
  process.exit(2);
}

const client = new pg.Client({ connectionString: url });
await client.connect();
try {
  if (reset) {
    await client.query(`
      drop schema if exists public cascade;
      create schema public;
      grant usage on schema public to anon, authenticated, service_role, supabase_auth_admin;
      grant all on schema public to postgres;
      alter default privileges in schema public grant all on tables to anon, authenticated, service_role;
      alter default privileges in schema public grant all on sequences to anon, authenticated, service_role;
      alter default privileges in schema public grant all on functions to anon, authenticated, service_role;
      drop schema if exists supabase_migrations cascade;
      delete from auth.users;
    `);
  }
  await client.query(`
    create schema if not exists supabase_migrations;
    create table if not exists supabase_migrations.schema_migrations (version text primary key, statements text[], name text);
  `);
  const done = new Set((await client.query('select version from supabase_migrations.schema_migrations')).rows.map((r) => r.version));
  const files = fs.readdirSync(dir).filter((f) => f.endsWith('.sql')).sort();
  let applied = 0;
  for (const file of files) {
    const [, version, name] = /^(\d+)_(.*)\.sql$/.exec(file) ?? [];
    if (!version) throw new Error(`Bad migration name: ${file}`);
    if (done.has(version)) continue;
    const sql = fs.readFileSync(path.join(dir, file), 'utf8');
    await client.query('begin');
    try {
      await client.query(sql);
      await client.query('insert into supabase_migrations.schema_migrations (version, name, statements) values ($1, $2, $3)', [version, name, [sql]]);
      await client.query('commit');
    } catch (e) {
      await client.query('rollback');
      throw new Error(`Migration ${file} failed: ${e.message}`);
    }
    applied++;
    console.log(`applied ${file}`);
  }
  await client.query("notify pgrst, 'reload schema'"); // make PostgREST pick up new tables/functions immediately
  console.log(applied ? `${applied} migration(s) applied.` : 'Database is up to date.');
} finally {
  await client.end();
}
