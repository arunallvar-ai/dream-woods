#!/usr/bin/env node
// Fails if anything that looks like a real secret is tracked / present in source, or if a server-only
// variable is referenced from client code. Scans git-tracked files (or the working tree if no git).
import { execFileSync } from 'node:child_process';
import { readFileSync, readdirSync, statSync } from 'node:fs';
import { join, relative } from 'node:path';

const root = process.cwd();
const SKIP_DIR = new Set(['node_modules', '.next', '.git', '.local-stack', 'coverage', 'playwright-report', 'test-results']);
const SKIP_FILE = /\.(png|jpe?g|gif|ico|woff2?|lock|tsbuildinfo)$|pnpm-lock\.yaml$/;

function files() {
  try {
    const out = execFileSync('git', ['ls-files', '-co', '--exclude-standard'], { cwd: root, encoding: 'utf8' });
    return out.split('\n').filter(Boolean);
  } catch {
    const acc = [];
    (function walk(d) {
      for (const e of readdirSync(d)) {
        if (SKIP_DIR.has(e)) continue;
        const p = join(d, e);
        if (statSync(p).isDirectory()) walk(p);
        else acc.push(relative(root, p));
      }
    })(root);
    return acc;
  }
}

const PATTERNS = [
  ['JWT-looking token', /eyJ[A-Za-z0-9_-]{15,}\.eyJ[A-Za-z0-9_-]{15,}\.[A-Za-z0-9_-]{10,}/],
  ['Supabase secret key', /sb_secret_[A-Za-z0-9_-]{10,}/],
  ['Private key block', /-----BEGIN (RSA |EC |OPENSSH )?PRIVATE KEY-----/],
  ['Postgres URL with a password', /postgres(ql)?:\/\/[^:\s/]+:(?!postgres@|\$|\{|<|password|your)[^@\s]{6,}@(?!127\.0\.0\.1|localhost)/i],
  ['AWS access key', /AKIA[0-9A-Z]{16}/],
];
// Test fixtures and local-only scripts are allowed to compute throw-away tokens at runtime, never to embed them.
const problems = [];
for (const f of files()) {
  if (SKIP_FILE.test(f) || f.startsWith('.local-stack/')) continue;
  let text;
  try { text = readFileSync(join(root, f), 'utf8'); } catch { continue; }
  for (const [label, re] of PATTERNS) if (re.test(text)) problems.push(`${f}: ${label}`);
  if (/^src\//.test(f) && /['"]use client['"]/.test(text) && /SUPABASE_SERVICE_ROLE_KEY|DATABASE_URL/.test(text)) {
    problems.push(`${f}: client component references a server-only variable`);
  }
  if (/^src\//.test(f) && /NEXT_PUBLIC_[A-Z_]*(SERVICE|SECRET|PASSWORD)/.test(text)) problems.push(`${f}: secret-looking NEXT_PUBLIC_ variable`);
}
if (problems.length) {
  console.error('✖ Possible secrets found:\n  ' + problems.join('\n  '));
  process.exit(1);
}
console.log('✔ No secrets or server-only variable leaks found.');
