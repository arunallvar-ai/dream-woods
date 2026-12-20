import { beforeAll, describe, expect, it } from 'vitest';
import { clientSchema, expenseSchema, incomeSchema, projectSchema, vendorSchema } from '@/lib/validations/schemas';
import { createClient, deleteClient, getClient, listClients, setClientArchived, updateClient } from '@/services/clients';
import { createProject, deleteProject, getProjectFinancials, listProjects, listRecentProjects, updateProject } from '@/services/projects';
import { createExpense, createIncome, listProjectTransactions } from '@/services/transactions';
import { createVendor, deleteVendor, listVendors, setVendorArchived, updateVendor } from '@/services/vendors';
import {
  createGstRate, createProjectType, deleteGstRate, deleteProjectType, getTheme, getWorkspaceSettings, listGstRates, listProjectTypes,
  renameProjectType, saveTheme, setDefaultGstRate, setGstRateActive, updateWorkspaceSettings,
} from '@/services/settings';
import { getDashboardTotals, getMonthlyReport, getProjectReport, getTransactionReport } from '@/services/reports';
import { createTenant, rupees, uuid, type TestTenant } from '../helpers/stack';

let t: TestTenant;
let typeId: string;
const cs = clientSchema({ requireContact: true });
const mkClient = (name: string, extra: Record<string, unknown> = {}) =>
  createClient(t.db, t.workspaceId, cs.parse({ name, mapsUrl: '', manualLocation: '', contactNumber: '9876543210', ...extra }));
const mkProject = (clientId: string, name: string, finalised = '1,00,000', extra: Record<string, unknown> = {}) =>
  createProject(t.db, t.workspaceId, projectSchema.parse({ clientId, name, projectTypeId: typeId, status: 'active', proposal: '', finalised, gstEnabled: false, gstRateBps: 0, ...extra }));

beforeAll(async () => {
  t = await createTenant('svc');
  typeId = (await listProjectTypes(t.db))[0]!.id;
});

describe('clients', () => {
  it('stores the exact Google Maps URL and the manual location independently', async () => {
    const url = 'https://www.google.com/maps/place/Kochi/@9.9312,76.2673,12z/data=!4m6!3m5';
    const both = await mkClient('Both Locations', { mapsUrl: url, manualLocation: '12 MG Road, Kochi' });
    expect(both.maps_url).toBe(url);
    expect(both.manual_location).toBe('12 MG Road, Kochi');
    const onlyManual = await mkClient('Manual Only', { manualLocation: 'Somewhere' });
    expect(onlyManual.maps_url).toBeNull();
    const onlyMap = await mkClient('Map Only', { mapsUrl: 'https://maps.app.goo.gl/abc123' });
    expect(onlyMap.manual_location).toBeNull();
    expect(onlyMap.maps_url).toBe('https://maps.app.goo.gl/abc123');
  });

  it('keeps phone numbers as text including country code and leading zeros', async () => {
    const c = await mkClient('Phone Client', { contactNumber: '+91 0987 65 4321' });
    expect(c.contact_number).toBe('+91 0987 65 4321');
  });

  it('edits only that client and bumps the version; a stale edit is rejected', async () => {
    const a = await mkClient('Edit Me');
    const b = await mkClient('Leave Me');
    const edited = await updateClient(t.db, a.id, cs.parse({ name: 'Edited', mapsUrl: '', manualLocation: 'New place', contactNumber: '9876543210' }), a.row_version);
    expect(edited.name).toBe('Edited');
    expect(edited.row_version).toBe(a.row_version + 1);
    expect((await getClient(t.db, b.id))?.name).toBe('Leave Me');
    await expect(updateClient(t.db, a.id, cs.parse({ name: 'Stale', mapsUrl: '', manualLocation: '', contactNumber: '9876543210' }), a.row_version)).rejects.toMatchObject({ code: 'conflict' });
    expect((await getClient(t.db, a.id))?.name).toBe('Edited');
  });

  it('double submit with the same request id creates one client (idempotent)', async () => {
    const requestId = uuid();
    const v = cs.parse({ name: 'Double Click', mapsUrl: '', manualLocation: '', contactNumber: '9876543210', requestId });
    const [x, y] = await Promise.all([createClient(t.db, t.workspaceId, v), createClient(t.db, t.workspaceId, v)]);
    expect(x.id).toBe(y.id);
    const found = await listClients(t.db, { q: 'Double Click' });
    expect(found.total).toBe(1);
  });

  it('searches by name, phone and location; paginates; hides archived by default', async () => {
    for (let i = 1; i <= 7; i++) await mkClient(`Zed Paged ${String(i).padStart(2, '0')}`, { contactNumber: `+91 90000 000${i}0` });
    const page1 = await listClients(t.db, { q: 'zed paged', page: 1, pageSize: 3 });
    const page3 = await listClients(t.db, { q: 'zed paged', page: 3, pageSize: 3 });
    expect(page1.total).toBe(7);
    expect(page1.rows).toHaveLength(3);
    expect(page3.rows).toHaveLength(1);
    expect(page1.rows.map((r) => r.name)).toEqual(['Zed Paged 01', 'Zed Paged 02', 'Zed Paged 03']);
    expect((await listClients(t.db, { q: '90000 00070' })).rows.map((r) => r.name)).toEqual(['Zed Paged 07']);
    expect((await listClients(t.db, { q: 'MG Road' })).rows.map((r) => r.name)).toContain('Both Locations');
    // hostile search text cannot break the filter
    for (const evil of ["a,b)", 'x%y_z', '"quote"', '*', "'; drop table clients; --"]) {
      await expect(listClients(t.db, { q: evil })).resolves.toBeDefined();
    }
    const c = await mkClient('Archive Me');
    await setClientArchived(t.db, c.id, true);
    expect((await listClients(t.db, { q: 'Archive Me' })).total).toBe(0);
    expect((await listClients(t.db, { q: 'Archive Me', includeArchived: true })).total).toBe(1);
    await setClientArchived(t.db, c.id, false);
    expect((await listClients(t.db, { q: 'Archive Me' })).total).toBe(1);
  });

  it('counts a client\'s projects and refuses to delete a client that has projects', async () => {
    const c = await mkClient('Has Projects');
    await mkProject(c.id, 'One');
    await mkProject(c.id, 'Two');
    const listed = await listClients(t.db, { q: 'Has Projects' });
    expect(listed.rows[0]?.projects[0]?.count).toBe(2);
    await expect(deleteClient(t.db, c.id)).rejects.toMatchObject({ code: 'in_use' });
    const empty = await mkClient('Deletable');
    await deleteClient(t.db, empty.id);
    expect(await getClient(t.db, empty.id)).toBeNull();
  });
});

describe('projects', () => {
  it('lets one client have many projects, with unique names per client only', async () => {
    const a = await mkClient('Multi Project');
    const b = await mkClient('Other Owner');
    await mkProject(a.id, 'Kitchen');
    await mkProject(a.id, 'Bedroom');
    await expect(mkProject(a.id, '  kitchen ')).rejects.toMatchObject({ code: 'duplicate' });
    await expect(mkProject(b.id, 'Kitchen')).resolves.toBeDefined(); // same name, different client is fine
    expect((await listProjects(t.db, { clientId: a.id })).total).toBe(2);
  });

  it('is idempotent on request id and enforces version checks on edit', async () => {
    const c = await mkClient('Proj Edit');
    const requestId = uuid();
    const [x, y] = await Promise.all([mkProject(c.id, 'Once', '1,00,000', { requestId }), mkProject(c.id, 'Once', '1,00,000', { requestId })]);
    expect(x.id).toBe(y.id);
    const upd = await updateProject(t.db, x.id, projectSchema.parse({ clientId: c.id, name: 'Once renamed', projectTypeId: typeId, status: 'completed', proposal: '90,000', finalised: '1,10,000', gstEnabled: false, gstRateBps: 0 }), x.row_version);
    expect(upd).toMatchObject({ name: 'Once renamed', status: 'completed', proposal_paise: rupees(90000), finalised_base_paise: rupees(110000) });
    await expect(updateProject(t.db, x.id, projectSchema.parse({ clientId: c.id, name: 'Late', projectTypeId: typeId, status: 'active', proposal: '', finalised: '', gstEnabled: false, gstRateBps: 0 }), x.row_version)).rejects.toMatchObject({ code: 'conflict' });
  });

  it('searches by project and client name, filters by status, orders by latest activity', async () => {
    const c = await mkClient('Activity Client');
    const old = await mkProject(c.id, 'Older Project');
    const fresh = await mkProject(c.id, 'Fresh Project', '1,00,000', { status: 'on_hold' });
    await new Promise((r) => setTimeout(r, 20));
    await createIncome(t.db, t.workspaceId, incomeSchema.parse({ clientId: c.id, projectId: old.id, paidOn: '2026-12-01', amount: '1000', note: '' }));
    const recent = await listRecentProjects(t.db, 2);
    expect(recent[0]?.project_id).toBe(old.id); // new income bumped last_activity_at
    expect((await listProjects(t.db, { q: 'activity client' })).total).toBe(2);
    expect((await listProjects(t.db, { q: 'activity client', status: 'on_hold' })).rows.map((r) => r.project_id)).toEqual([fresh.id]);
  });

  it('refuses to delete a project that has financial history, allows deleting an empty one', async () => {
    const c = await mkClient('Delete Proj');
    const used = await mkProject(c.id, 'Used');
    await createIncome(t.db, t.workspaceId, incomeSchema.parse({ clientId: c.id, projectId: used.id, paidOn: '2026-12-01', amount: '1000', note: '' }));
    await expect(deleteProject(t.db, used.id)).rejects.toMatchObject({ code: 'in_use' });
    const empty = await mkProject(c.id, 'Empty');
    await deleteProject(t.db, empty.id);
    expect(await getProjectFinancials(t.db, empty.id)).toBeNull();
  });
});

describe('vendors', () => {
  it('create / search / edit / archive / delete-when-safe', async () => {
    const v = await createVendor(t.db, t.workspaceId, vendorSchema().parse({ name: 'Lakshmi Electricals', contactNumber: '+91 98470 12345', category: 'Electrician', address: 'Edappally' }));
    expect(v.category).toBe('Electrician');
    expect((await listVendors(t.db, { q: 'lakshmi' })).total).toBe(1);
    expect((await listVendors(t.db, { q: 'edappally' })).total).toBe(1);
    expect((await listVendors(t.db, { category: 'Electrician' })).rows.map((r) => r.name)).toContain('Lakshmi Electricals');
    const edited = await updateVendor(t.db, v.id, vendorSchema().parse({ name: 'Lakshmi Electricals & Co', contactNumber: '', category: 'Electrician', address: '' }), v.row_version);
    expect(edited.contact_number).toBeNull();
    await setVendorArchived(t.db, v.id, true);
    expect((await listVendors(t.db, { q: 'lakshmi' })).total).toBe(0);
    expect((await listVendors(t.db, { q: 'lakshmi', includeArchived: true })).total).toBe(1);
    await deleteVendor(t.db, v.id); // unused → allowed
    expect((await listVendors(t.db, { q: 'lakshmi', includeArchived: true })).total).toBe(0);
  });
  it('rejects unknown categories at the database level', async () => {
    const res = await t.db.from('vendors').insert({ workspace_id: t.workspaceId, name: 'x', category: 'Wizard' });
    expect(res.error?.code).toBe('23514');
  });
});

describe('settings: project types, GST rates, preferences', () => {
  it('seeds the spec\'s project types and GST slabs, and manages them', async () => {
    const types = await listProjectTypes(t.db);
    expect(types.map((x) => x.name).sort()).toEqual(['Apartment', 'Commercial', 'Office', 'Renovation', 'Residential', 'Villa']);
    const gst = await listGstRates(t.db);
    expect(gst.map((g) => g.rate_bps)).toEqual([500, 1200, 1800, 2800]);
    expect(gst.find((g) => g.is_default)?.rate_bps).toBe(1800);
  });

  it('project types: add, rename, duplicate-protect, delete unused, archive when used', async () => {
    const added = await createProjectType(t.db, t.workspaceId, 'Hospitality');
    await expect(createProjectType(t.db, t.workspaceId, ' hospitality ')).rejects.toMatchObject({ code: 'duplicate' });
    const renamed = await renameProjectType(t.db, added.id, 'Hotel', added.row_version);
    expect(renamed.name).toBe('Hotel');
    expect(await deleteProjectType(t.db, added.id)).toBe('deleted');

    const used = await createProjectType(t.db, t.workspaceId, 'Boutique');
    const c = await mkClient('Type User');
    const p = await createProject(t.db, t.workspaceId, projectSchema.parse({ clientId: c.id, name: 'Boutique job', projectTypeId: used.id, status: 'active', proposal: '', finalised: '', gstEnabled: false, gstRateBps: 0 }));
    expect(await deleteProjectType(t.db, used.id)).toBe('archived');
    expect((await listProjectTypes(t.db)).map((x) => x.name)).not.toContain('Boutique');
    expect((await listProjectTypes(t.db, { includeArchived: true })).map((x) => x.name)).toContain('Boutique');
    expect((await getProjectFinancials(t.db, p.id))?.project_type_name).toBe('Boutique'); // history intact
  });

  it('GST rates: add (fractional ok), duplicate-protect, deactivate, one default, delete', async () => {
    const r = await createGstRate(t.db, t.workspaceId, 250, '2.5%');
    await expect(createGstRate(t.db, t.workspaceId, 250, 'again')).rejects.toMatchObject({ code: 'duplicate' });
    await setDefaultGstRate(t.db, r.id);
    expect((await listGstRates(t.db)).filter((g) => g.is_default).map((g) => g.rate_bps)).toEqual([250]);
    await setGstRateActive(t.db, r.id, false);
    const after = await listGstRates(t.db);
    expect(after.find((g) => g.id === r.id)).toMatchObject({ is_active: false, is_default: false });
    expect((await listGstRates(t.db, { activeOnly: true })).map((g) => g.id)).not.toContain(r.id);
    await deleteGstRate(t.db, r.id);
    expect((await listGstRates(t.db)).map((g) => g.rate_bps)).not.toContain(250);
  });

  it('workspace settings and theme preference persist', async () => {
    const s = await updateWorkspaceSettings(t.db, t.workspaceId, { gstOnFinalisedEnabled: false, gstOnAdditionalWorkEnabled: true, requireClientContact: false });
    expect(s).toMatchObject({ gst_on_finalised_enabled: false, require_client_contact: false });
    expect((await getWorkspaceSettings(t.db, t.workspaceId)).gst_on_finalised_enabled).toBe(false);
    await updateWorkspaceSettings(t.db, t.workspaceId, { gstOnFinalisedEnabled: true, gstOnAdditionalWorkEnabled: true, requireClientContact: true });
    expect(await getTheme(t.db, t.userId)).toBe('system');
    await saveTheme(t.db, t.userId, 'light');
    expect(await getTheme(t.db, t.userId)).toBe('light');
    await saveTheme(t.db, t.userId, 'dark');
    expect(await getTheme(t.db, t.userId)).toBe('dark');
    expect((await t.db.from('user_preferences').upsert({ user_id: t.userId, theme: 'neon' })).error).not.toBeNull();
  });
});

describe('reports, dashboard totals and transaction history', () => {
  let t2: TestTenant;
  let c1: string, c2: string, p1: string, p2: string, vendorId: string;

  beforeAll(async () => {
    t2 = await createTenant('rep');
    const mk = (name: string) => createClient(t2.db, t2.workspaceId, cs.parse({ name, mapsUrl: '', manualLocation: '', contactNumber: '9876543210' }));
    c1 = (await mk('Report Client One')).id;
    c2 = (await mk('Report Client Two')).id;
    const tid = (await listProjectTypes(t2.db))[0]!.id;
    const mp = (clientId: string, name: string, finalised: string, status = 'active') =>
      createProject(t2.db, t2.workspaceId, projectSchema.parse({ clientId, name, projectTypeId: tid, status, proposal: '', finalised, gstEnabled: true, gstRateBps: 1800 }));
    p1 = (await mp(c1, 'Alpha', '1,00,000')).id; // total 1,18,000
    p2 = (await mp(c2, 'Beta', '2,00,000', 'completed')).id; // total 2,36,000
    vendorId = (await createVendor(t2.db, t2.workspaceId, vendorSchema().parse({ name: 'Report Painter', contactNumber: '', category: 'Painter', address: '' }))).id;
    const inc = (clientId: string, projectId: string, paidOn: string, amount: string, note = '') =>
      createIncome(t2.db, t2.workspaceId, incomeSchema.parse({ clientId, projectId, paidOn, amount, note }));
    await inc(c1, p1, '2026-10-05', '30,000', 'advance');
    await inc(c1, p1, '2026-11-05', '20,000', 'progress');
    await inc(c2, p2, '2026-11-20', '1,00,000', 'advance');
    await createExpense(t2.db, t2.workspaceId, c1, expenseSchema.parse({ payeeMode: 'vendor', vendorId, payeeName: '', projectId: p1, paidOn: '2026-11-10', amount: '15,000', purpose: 'Painting', note: '' }));
    await createExpense(t2.db, t2.workspaceId, c2, expenseSchema.parse({ payeeMode: 'manual', vendorId: '', payeeName: 'Tempo', projectId: p2, paidOn: '2026-12-02', amount: '5,000', purpose: 'Transport', note: '' }));
  });

  it('dashboard totals come from active records only', async () => {
    const totals = await getDashboardTotals(t2.db);
    expect(totals).toMatchObject({ active_projects: 1, total_clients: 2, income_paise: rupees(150000), expense_paise: rupees(20000) });
    // voiding one income changes the dashboard
    const tx = (await t2.db.from('transactions').select('id').eq('amount_paise', rupees(20000)).eq('kind', 'income').single()).data!;
    await t2.db.from('transactions').update({ voided_at: new Date().toISOString() }).eq('id', tx.id);
    expect((await getDashboardTotals(t2.db)).income_paise).toBe(rupees(130000));
    // void is permanent; put the number back by adding a fresh payment so later assertions are simple
    await createIncome(t2.db, t2.workspaceId, incomeSchema.parse({ clientId: c1, projectId: p1, paidOn: '2026-11-05', amount: '20,000', note: 'progress' }));
    expect((await getDashboardTotals(t2.db)).income_paise).toBe(rupees(150000));
  });

  it('project report: totals, filters by client / project / date range', async () => {
    const all = await getProjectReport(t2.db, {});
    expect(all.map((r) => r.project_name)).toEqual(['Alpha', 'Beta']);
    const alpha = all.find((r) => r.project_name === 'Alpha')!;
    expect(alpha).toMatchObject({ total_value_paise: rupees(118000), income_paise: rupees(50000), expense_paise: rupees(15000) });
    expect((await getProjectReport(t2.db, { clientId: c2 })).map((r) => r.project_name)).toEqual(['Beta']);
    expect((await getProjectReport(t2.db, { projectId: p1 })).map((r) => r.project_name)).toEqual(['Alpha']);
    const nov = await getProjectReport(t2.db, { from: '2026-11-01', to: '2026-11-30' });
    expect(nov.find((r) => r.project_name === 'Alpha')).toMatchObject({ income_paise: rupees(20000), expense_paise: rupees(15000) });
    expect(nov.find((r) => r.project_name === 'Beta')).toMatchObject({ income_paise: rupees(100000), expense_paise: 0 });
    // a project with no activity in range still appears, with zeros
    const dec = await getProjectReport(t2.db, { from: '2026-12-01', to: '2026-12-31' });
    expect(dec.find((r) => r.project_name === 'Alpha')).toMatchObject({ income_paise: 0, expense_paise: 0 });
  });

  it('monthly report groups income and expense by month', async () => {
    const m = await getMonthlyReport(t2.db, {});
    expect(m).toEqual([
      { month: '2026-10-01', income_paise: rupees(30000), expense_paise: 0 },
      { month: '2026-11-01', income_paise: rupees(120000), expense_paise: rupees(15000) },
      { month: '2026-12-01', income_paise: 0, expense_paise: rupees(5000) },
    ]);
    expect((await getMonthlyReport(t2.db, { clientId: c1 })).reduce((a, r) => a + r.income_paise, 0)).toBe(rupees(50000));
  });

  it('transaction history: filter by kind, client, project, date, vendor category, text; paginated', async () => {
    const all = await getTransactionReport(t2.db, {});
    expect(all.total).toBe(5);
    expect(all.rows[0]).toMatchObject({ paid_on: '2026-12-02', kind: 'expense' }); // newest first
    expect((await getTransactionReport(t2.db, { kind: 'income' })).total).toBe(3);
    expect((await getTransactionReport(t2.db, { clientId: c2 })).total).toBe(2);
    expect((await getTransactionReport(t2.db, { projectId: p1, kind: 'expense' })).rows[0]?.vendors?.name).toBe('Report Painter');
    expect((await getTransactionReport(t2.db, { from: '2026-11-01', to: '2026-11-30' })).total).toBe(3);
    expect((await getTransactionReport(t2.db, { vendorCategory: 'Painter' })).total).toBe(1);
    expect((await getTransactionReport(t2.db, { q: 'transport' })).total).toBe(1);
    expect((await getTransactionReport(t2.db, { q: 'tempo' })).total).toBe(1); // manual payee name
    const p = await getTransactionReport(t2.db, { pageSize: 2, page: 3 });
    expect(p.rows).toHaveLength(1);
    expect(p.total).toBe(5);
  });

  it('project transaction lists page correctly and hide voided entries by default', async () => {
    const list = await listProjectTransactions(t2.db, { projectId: p1, kind: 'income' });
    expect(list.total).toBe(2);
    const withVoided = await listProjectTransactions(t2.db, { projectId: p1, kind: 'income', includeVoided: true });
    expect(withVoided.total).toBe(3);
    expect(withVoided.rows.filter((r) => r.voided_at).length).toBe(1);
  });
});
