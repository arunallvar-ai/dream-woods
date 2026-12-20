#!/usr/bin/env node
// Creates a confirmed Supabase Auth user and gives them a workspace (new, or an existing one).
// Signup is closed in the app, so this is how the first (and any additional) user is created.
//
//   node --env-file-if-exists=.env.local scripts/admin-create-user.mjs \
//        --email owner@example.com --name "Owner Name" --workspace "Dream Woods"
//   ... --workspace-id <uuid>     add the user to an existing workspace instead
//   ... --role owner|admin|member  (default: owner for a new workspace, member otherwise)
//
// Password: read from ADMIN_USER_PASSWORD, otherwise a strong one is generated and printed ONCE.
// Needs NEXT_PUBLIC_SUPABASE_URL and SUPABASE_SERVICE_ROLE_KEY (server-side secret; never commit it).
import { randomBytes } from 'node:crypto';
import { createClient } from '@supabase/supabase-js';

function arg(name) {
  const i = process.argv.indexOf(`--${name}`);
  return i > -1 ? process.argv[i + 1] : undefined;
}
const fail = (m) => {
  console.error(`✖ ${m}`);
  process.exit(1);
};

const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
const serviceKey = process.env.SUPABASE_SERVICE_ROLE_KEY;
if (!url || !serviceKey) fail('Set NEXT_PUBLIC_SUPABASE_URL and SUPABASE_SERVICE_ROLE_KEY (see .env.example).');

const email = arg('email')?.trim().toLowerCase();
if (!email || !/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email)) fail('--email is required and must be a valid address.');
const name = arg('name')?.trim() || email.split('@')[0];
const workspaceId = arg('workspace-id');
const workspaceName = arg('workspace') || 'Dream Woods';
const role = arg('role') || (workspaceId ? 'member' : 'owner');
if (!['owner', 'admin', 'member'].includes(role)) fail('--role must be owner, admin or member.');

let password = process.env.ADMIN_USER_PASSWORD;
const generated = !password;
if (generated) password = randomBytes(15).toString('base64url');
if (password.length < 10) fail('Password must be at least 10 characters.');

const admin = createClient(url, serviceKey, { auth: { persistSession: false, autoRefreshToken: false } });

const created = await admin.auth.admin.createUser({ email, password, email_confirm: true, user_metadata: { full_name: name } });
if (created.error || !created.data.user) fail(`Could not create the user: ${created.error?.message ?? 'unknown error'}`);
const userId = created.data.user.id;

let ws = workspaceId;
if (ws) {
  const { error } = await admin.from('workspace_members').insert({ workspace_id: ws, user_id: userId, role });
  if (error) fail(`User created, but joining the workspace failed: ${error.message}`);
} else {
  const r = await admin.rpc('bootstrap_workspace', { p_name: workspaceName, p_owner: userId });
  if (r.error) fail(`User created, but creating the workspace failed: ${r.error.message}`);
  ws = r.data;
}

console.log(`✔ User ${email} created (role: ${role}, workspace: ${ws})`);
if (generated) console.log(`  Generated password (shown once, change it after first sign-in): ${password}`);
