#!/usr/bin/env node
// DEV-ONLY demo data: one workspace, one user, three clients, four projects, GST/additional work, income and expenses.
// Refuses to run against anything but a local Supabase stack. Never use against production.
//   pnpm db:seed:dev          (reads .env.local; user: demo@dreamwoods.test / DreamWoods-Demo-2026)
import { createClient } from '@supabase/supabase-js';

const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
const key = process.env.SUPABASE_SERVICE_ROLE_KEY;
if (!url || !key) throw new Error('Set NEXT_PUBLIC_SUPABASE_URL and SUPABASE_SERVICE_ROLE_KEY (use .env.local).');
if (!/^https?:\/\/(127\.0\.0\.1|localhost)(:|\/|$)/.test(url)) {
  console.error('✖ Refusing to seed: this script only runs against a local stack (127.0.0.1 / localhost).');
  process.exit(1);
}
const email = 'demo@dreamwoods.test';
const password = process.env.ADMIN_USER_PASSWORD || 'DreamWoods-Demo-2026';
const db = createClient(url, key, { auth: { persistSession: false, autoRefreshToken: false } });
const must = (r, what) => {
  if (r.error) throw new Error(`${what}: ${r.error.message}`);
  return r.data;
};

const existing = await db.auth.admin.listUsers({ perPage: 1000 });
const found = existing.data?.users?.find((u) => u.email === email);
if (found) {
  console.log(`Demo user already exists (${email}). Reset the DB with \`pnpm db:reset:local\` to reseed.`);
  process.exit(0);
}
const user = must(await db.auth.admin.createUser({ email, password, email_confirm: true, user_metadata: { full_name: 'Demo Owner' } }), 'user').user;
const ws = must(await db.rpc('bootstrap_workspace', { p_name: 'Dream Woods (demo)', p_owner: user.id }), 'workspace');
const types = Object.fromEntries(must(await db.from('project_types').select('id,name').eq('workspace_id', ws), 'types').map((t) => [t.name, t.id]));
const rs = (n) => Math.round(n * 100);

const clients = must(
  await db.from('clients').insert([
    { workspace_id: ws, name: 'Anil Menon', contact_number: '+91 98470 12345', maps_url: 'https://maps.app.goo.gl/AbCdEf12345', manual_location: 'Panampilly Nagar, Kochi' },
    { workspace_id: ws, name: 'Reena Thomas', contact_number: '+91 99950 22110', manual_location: 'Kowdiar, Thiruvananthapuram' },
    { workspace_id: ws, name: 'Hari Nair', contact_number: '+91 94470 88123', maps_url: 'https://www.google.com/maps/place/Calicut', manual_location: 'Calicut' },
  ]).select('id,name'),
  'clients',
);
const c = Object.fromEntries(clients.map((x) => [x.name, x.id]));
const projects = must(
  await db.from('projects').insert([
    { workspace_id: ws, client_id: c['Anil Menon'], project_type_id: types.Residential, name: '3BHK Interiors', proposal_paise: rs(900000), finalised_base_paise: rs(1000000), gst_enabled: true, gst_rate_bps: 1800 },
    { workspace_id: ws, client_id: c['Anil Menon'], project_type_id: types.Office, name: 'Office fit-out', proposal_paise: rs(450000), finalised_base_paise: rs(400000) },
    { workspace_id: ws, client_id: c['Reena Thomas'], project_type_id: types.Villa, name: 'Villa renovation', proposal_paise: rs(2500000), finalised_base_paise: rs(2200000), gst_enabled: true, gst_rate_bps: 1200 },
    { workspace_id: ws, client_id: c['Hari Nair'], project_type_id: types.Apartment, name: 'Apartment 7C', proposal_paise: 0, finalised_base_paise: rs(650000), status: 'completed' },
  ]).select('id,name,client_id'),
  'projects',
);
const p = Object.fromEntries(projects.map((x) => [x.name, x]));
must(await db.from('additional_work').insert({ workspace_id: ws, project_id: p['3BHK Interiors'].id, description: 'False ceiling extension', base_paise: rs(100000), gst_enabled: true, gst_rate_bps: 1800 }).select('id'), 'additional work');
const vendor = must(await db.from('vendors').insert({ workspace_id: ws, name: 'Sree Narayana Wood Works', category: 'Carpenter', contact_number: '+91 99950 11122', address: 'Kaloor, Kochi' }).select('id').single(), 'vendor');
const tx = (proj, kind, amount, paid_on, extra) => ({ workspace_id: ws, project_id: proj.id, client_id: proj.client_id, kind, amount_paise: rs(amount), paid_on, ...extra });
must(
  await db.from('transactions').insert([
    tx(p['3BHK Interiors'], 'income', 500000, '2026-10-05', { note: 'Advance' }),
    tx(p['3BHK Interiors'], 'expense', 200000, '2026-11-02', { vendor_id: vendor.id, purpose: 'Carpentry advance' }),
    tx(p['Villa renovation'], 'income', 800000, '2026-11-20', { note: 'First milestone' }),
    tx(p['Villa renovation'], 'expense', 150000, '2026-12-01', { payee_name: 'Local transport operator', purpose: 'Material transport' }),
    tx(p['Apartment 7C'], 'income', 650000, '2026-09-15', { note: 'Final settlement' }),
  ]).select('id'),
  'transactions',
);
console.log(`✔ Demo data created. Sign in with ${email} / ${password}`);
