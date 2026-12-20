import { beforeAll, describe, expect, it } from 'vitest';
import { adminClient, anonClient, createTenant, rupees, uuid, type TestTenant } from '../helpers/stack';

/**
 * Workspace isolation, verified through the real PostgREST + GoTrue + Postgres RLS stack.
 * Two tenants (A, B), each with data; B must never see or touch A's data — and vice versa.
 */
describe('RLS: workspace isolation', () => {
  let a: TestTenant;
  let b: TestTenant;
  const ids = {} as { clientA: string; projectA: string; vendorA: string; txA: string; awA: string; typeA: string };

  beforeAll(async () => {
    [a, b] = await Promise.all([createTenant('alpha'), createTenant('bravo')]);
    const client = await a.db.from('clients').insert({ workspace_id: a.workspaceId, name: 'Alpha Client', contact_number: '+91 98765 43210' }).select().single();
    expect(client.error).toBeNull();
    ids.clientA = client.data!.id;
    const project = await a.db
      .from('projects')
      .insert({ workspace_id: a.workspaceId, client_id: ids.clientA, name: 'Alpha Project', finalised_base_paise: rupees(500000), gst_enabled: true, gst_rate_bps: 1800 })
      .select()
      .single();
    expect(project.error).toBeNull();
    ids.projectA = project.data!.id;
    const vendor = await a.db.from('vendors').insert({ workspace_id: a.workspaceId, name: 'Alpha Carpenter', category: 'Carpenter' }).select().single();
    ids.vendorA = vendor.data!.id;
    const tx = await a.db
      .from('transactions')
      .insert({ workspace_id: a.workspaceId, project_id: ids.projectA, client_id: ids.clientA, kind: 'income', amount_paise: rupees(100000), paid_on: '2026-12-01' })
      .select()
      .single();
    expect(tx.error).toBeNull();
    ids.txA = tx.data!.id;
    const aw = await a.db
      .from('additional_work')
      .insert({ workspace_id: a.workspaceId, project_id: ids.projectA, description: 'Extra', base_paise: rupees(1000) })
      .select()
      .single();
    ids.awA = aw.data!.id;
    ids.typeA = (await a.db.from('project_types').select('id').limit(1).single()).data!.id;
  });

  const TABLES = ['clients', 'projects', 'additional_work', 'vendors', 'transactions', 'project_types', 'gst_rates', 'workspace_settings', 'audit_logs', 'workspaces', 'workspace_members'];

  it.each(TABLES)('user B cannot read workspace A rows in %s', async (table) => {
    const res = await b.db.from(table).select('*').eq(table === 'workspaces' ? 'id' : 'workspace_id', a.workspaceId);
    expect(res.error).toBeNull();
    expect(res.data).toEqual([]);
  });

  it('user A can read their own data (control)', async () => {
    const res = await a.db.from('projects').select('id').eq('id', ids.projectA);
    expect(res.data).toHaveLength(1);
  });

  it('views and report functions are also workspace-scoped', async () => {
    const view = await b.db.from('project_financials').select('*');
    expect(view.data).toEqual([]);
    const own = await a.db.from('project_financials').select('*');
    expect(own.data).toHaveLength(1);
    const totals = await b.db.rpc('dashboard_totals');
    expect(totals.data?.[0]).toMatchObject({ active_projects: 0, total_clients: 0, income_paise: 0, expense_paise: 0 });
    const report = await b.db.rpc('report_project_summary', {});
    expect(report.data).toEqual([]);
    const monthly = await b.db.rpc('report_monthly', {});
    expect(monthly.data).toEqual([]);
  });

  it('user B cannot update workspace A rows (affects 0 rows)', async () => {
    const upd = await b.db.from('clients').update({ name: 'HACKED' }).eq('id', ids.clientA).select();
    expect(upd.data).toEqual([]);
    const upd2 = await b.db.from('transactions').update({ amount_paise: 1 }).eq('id', ids.txA).select();
    expect(upd2.data).toEqual([]);
    const check = await adminClient().from('clients').select('name').eq('id', ids.clientA).single();
    expect(check.data?.name).toBe('Alpha Client');
    const tx = await adminClient().from('transactions').select('amount_paise').eq('id', ids.txA).single();
    expect(tx.data?.amount_paise).toBe(rupees(100000));
  });

  it('user B cannot delete workspace A rows', async () => {
    await b.db.from('clients').delete().eq('id', ids.clientA);
    await b.db.from('vendors').delete().eq('id', ids.vendorA);
    await b.db.from('project_types').delete().eq('id', ids.typeA);
    const still = await adminClient().from('clients').select('id').eq('id', ids.clientA);
    expect(still.data).toHaveLength(1);
    const v = await adminClient().from('vendors').select('id').eq('id', ids.vendorA);
    expect(v.data).toHaveLength(1);
    expect((await adminClient().from('project_types').select('id').eq('id', ids.typeA)).data).toHaveLength(1);
  });

  it('user B cannot insert rows INTO workspace A (RLS WITH CHECK)', async () => {
    const res = await b.db.from('clients').insert({ workspace_id: a.workspaceId, name: 'Intruder' });
    expect(res.error?.code).toBe('42501');
    const res2 = await b.db.from('transactions').insert({
      workspace_id: a.workspaceId, project_id: ids.projectA, client_id: ids.clientA, kind: 'income', amount_paise: 100, paid_on: '2026-12-01',
    });
    expect(res2.error).not.toBeNull();
  });

  it('user B cannot attach their own rows to workspace A data (composite FKs)', async () => {
    // B tries to create a project in B's workspace pointing at A's client
    const res = await b.db.from('projects').insert({ workspace_id: b.workspaceId, client_id: ids.clientA, name: 'Cross link' });
    expect(res.error?.code).toBe('23503');
    // B tries to record a transaction in B's workspace against A's project
    const res2 = await b.db.from('transactions').insert({
      workspace_id: b.workspaceId, project_id: ids.projectA, client_id: ids.clientA, kind: 'income', amount_paise: 100, paid_on: '2026-12-01',
    });
    expect(res2.error?.code).toBe('23503');
  });

  it('workspace_id cannot be changed to move a row between workspaces', async () => {
    const res = await a.db.from('clients').update({ workspace_id: b.workspaceId }).eq('id', ids.clientA).select();
    expect(res.error).not.toBeNull();
    expect((await adminClient().from('clients').select('workspace_id').eq('id', ids.clientA).single()).data?.workspace_id).toBe(a.workspaceId);
  });

  it('anonymous (not signed in) clients get nothing and cannot write', async () => {
    const anon = anonClient();
    for (const t of TABLES) {
      const res = await anon.from(t).select('*');
      expect(res.data ?? []).toEqual([]);
    }
    const ins = await anon.from('clients').insert({ workspace_id: a.workspaceId, name: 'anon' });
    expect(ins.error).not.toBeNull();
    const rpc = await anon.rpc('dashboard_totals');
    expect(rpc.error).not.toBeNull();
  });

  it('members cannot create workspaces or memberships for themselves, nor call bootstrap_workspace', async () => {
    const ws = await b.db.from('workspaces').insert({ name: 'sneaky' });
    expect(ws.error).not.toBeNull();
    const m = await b.db.from('workspace_members').insert({ workspace_id: a.workspaceId, user_id: b.userId, role: 'owner' });
    expect(m.error).not.toBeNull();
    const boot = await b.db.rpc('bootstrap_workspace', { p_name: 'x', p_owner: b.userId });
    expect(boot.error).not.toBeNull();
    const boot2 = await anonClient().rpc('bootstrap_workspace', { p_name: 'x', p_owner: b.userId });
    expect(boot2.error).not.toBeNull();
    // and B is still only in their own workspace
    const mine = await b.db.from('workspace_members').select('workspace_id');
    expect(mine.data?.map((r) => r.workspace_id)).toEqual([b.workspaceId]);
  });

  it('financial history cannot be hard-deleted through the API (no DELETE privilege)', async () => {
    const del = await a.db.from('transactions').delete().eq('id', ids.txA);
    expect(del.error).not.toBeNull();
    const del2 = await a.db.from('additional_work').delete().eq('id', ids.awA);
    expect(del2.error).not.toBeNull();
    expect((await adminClient().from('transactions').select('id').eq('id', ids.txA)).data).toHaveLength(1);
  });

  it('the audit log is read-only for users', async () => {
    const ins = await a.db.from('audit_logs').insert({ workspace_id: a.workspaceId, table_name: 'x', action: 'fake' });
    expect(ins.error).not.toBeNull();
    const upd = await a.db.from('audit_logs').update({ action: 'tampered' }).eq('workspace_id', a.workspaceId).select();
    expect(upd.error ?? upd.data?.length === 0).toBeTruthy();
    const del = await a.db.from('audit_logs').delete().eq('workspace_id', a.workspaceId);
    expect(del.error).not.toBeNull();
    const mine = await a.db.from('audit_logs').select('table_name, action').eq('table_name', 'transactions');
    expect(mine.data?.length).toBeGreaterThan(0);
  });

  it('preferences and profiles are private to the user', async () => {
    const prefsB = await b.db.from('user_preferences').select('*');
    expect(prefsB.data?.every((r) => r.user_id === b.userId)).toBe(true);
    const sneaky = await b.db.from('user_preferences').insert({ user_id: a.userId, theme: 'dark' });
    expect(sneaky.error).not.toBeNull();
    const profiles = await b.db.from('profiles').select('id');
    expect(profiles.data?.map((p) => p.id)).toEqual([b.userId]);
    const rename = await b.db.from('profiles').update({ full_name: 'pwned' }).eq('id', a.userId).select();
    expect(rename.data).toEqual([]);
  });

  it('forged JWTs are rejected by the API', async () => {
    const { createClient } = await import('@supabase/supabase-js');
    // Structurally valid JWT claiming service_role, signed with the WRONG secret — built at runtime on purpose.
    const enc = (o: object) => Buffer.from(JSON.stringify(o)).toString('base64url');
    const forgedToken = `${enc({ alg: 'HS256', typ: 'JWT' })}.${enc({ role: 'service_role' })}.${'A'.repeat(43)}`;
    const forged = createClient(process.env.TEST_SUPABASE_URL ?? 'http://127.0.0.1:54321', forgedToken, {
      auth: { persistSession: false },
    });
    const res = await forged.from('clients').select('*');
    expect(res.error).not.toBeNull();
    expect(res.data ?? []).toEqual([]);
  });

  it('random uuids resolve to nothing, not errors that leak existence', async () => {
    const res = await b.db.from('clients').select('*').eq('id', uuid());
    expect(res.data).toEqual([]);
  });
});
