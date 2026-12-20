#!/usr/bin/env node
/**
 * Static safety checks over supabase/migrations (CI "migration check"):
 *  - file names are `<14-digit version>_<name>.sql`, versions unique and sorted
 *  - every table created in `public` has RLS enabled
 *  - every table has at least one policy (or is intentionally unexposed)
 *  - no `grant ... to anon` on tables, no `disable row level security`
 *  - SECURITY DEFINER functions pin their search_path
 */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const dir = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', 'supabase', 'migrations');
const files = fs.readdirSync(dir).filter((f) => f.endsWith('.sql')).sort();
const problems = [];
const versions = new Set();
for (const f of files) {
  const m = /^(\d{14})_[a-z0-9_]+\.sql$/.exec(f);
  if (!m) problems.push(`bad file name: ${f}`);
  else if (versions.has(m[1])) problems.push(`duplicate version: ${m[1]}`);
  else versions.add(m[1]);
}
const sql = files.map((f) => fs.readFileSync(path.join(dir, f), 'utf8')).join('\n');
const stripped = sql.replace(/--.*$/gm, '');

const tables = [...stripped.matchAll(/create table (?:if not exists )?public\.(\w+)/gi)].map((m) => m[1]);
for (const t of tables) {
  const rls = new RegExp(`alter table public\\.${t}\\s+enable row level security`, 'i').test(stripped);
  // tables enabled in a loop: look for the table name inside a foreach array that precedes "enable row level security"
  const looped = /foreach t in array array\[([^\]]+)\][\s\S]{0,400}enable row level security/i.test(stripped) &&
    new RegExp(`'${t}'`).test(stripped);
  const hasPolicy = new RegExp(`create policy[^;]*on public\\.${t}\\b`, 'i').test(stripped) || new RegExp(`'${t}'`).test(stripped.slice(stripped.indexOf('create policy')));
  if (!rls && !looped) problems.push(`table public.${t} has no "enable row level security"`);
  if (!hasPolicy) problems.push(`table public.${t} has no policy`);
}
if (/grant[^;]+on[^;]+tables[^;]+to[^;]*\banon\b/i.test(stripped.replace(/alter default privileges[^;]*;/gi, ''))) problems.push('grants table privileges to anon');
if (/disable row level security/i.test(stripped)) problems.push('disables row level security');
for (const m of stripped.matchAll(/create (?:or replace )?function\s+([\w.]+)[\s\S]*?(?=\$\$;|\$\$ *;|\nend \$\$)/gi)) {
  const header = m[0].slice(0, 400);
  if (/security definer/i.test(header) && !/set search_path/i.test(m[0].slice(0, 600))) problems.push(`SECURITY DEFINER function ${m[1]} does not set search_path`);
}
if (problems.length) {
  console.error('Migration check FAILED:\n - ' + problems.join('\n - '));
  process.exit(1);
}
console.log(`Migration check passed: ${files.length} files, ${tables.length} tables, RLS enabled on all.`);
