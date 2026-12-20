import { beforeAll, describe, expect, it } from 'vitest';
import { calcGstPaise } from '@/lib/financial/gst';
import { computeProjectValuation } from '@/lib/financial/valuation';
import { computeFinancialSummary } from '@/lib/financial/summary';
import { createClient } from '@/services/clients';
import { createProject, getProjectFinancials, updateProject } from '@/services/projects';
import { createAdditionalWork, deleteAdditionalWork, listAdditionalWork, updateAdditionalWork } from '@/services/additional-work';
import { createExpense, createIncome, updateExpense, updateIncome, voidTransaction } from '@/services/transactions';
import { createVendor } from '@/services/vendors';
import { listProjectTypes } from '@/services/settings';
import { clientSchema, projectSchema, additionalWorkSchema, incomeSchema, expenseSchema, vendorSchema } from '@/lib/validations/schemas';
import { createTenant, rupees, uuid, type TestTenant } from '../helpers/stack';
import { ServiceError } from '@/services/errors';

let t: TestTenant;
let clientId: string;
let typeId: string;

const parseProject = (o: Record<string, unknown>) =>
  projectSchema.parse({ clientId, name: 'P', projectTypeId: typeId, status: 'active', proposal: '', finalised: '', gstEnabled: false, gstRateBps: 0, ...o });
const parseAw = (o: Record<string, unknown>) => additionalWorkSchema.parse({ description: 'Work', amount: '1000', gstEnabled: false, gstRateBps: 0, ...o });

beforeAll(async () => {
  t = await createTenant('fin');
  const c = await createClient(t.db, t.workspaceId, clientSchema({ requireContact: true }).parse({ name: 'Fin Client', mapsUrl: '', manualLocation: '', contactNumber: '9876543210' }));
  clientId = c.id;
  typeId = (await listProjectTypes(t.db))[0]!.id;
});

describe('GST: database generated columns agree with the TypeScript engine', () => {
  it('matches for a spread of bases and rates, including half-paisa boundaries', async () => {
    const project = await createProject(t.db, t.workspaceId, parseProject({ name: 'Parity' }));
    const cases: Array<[number, number]> = [
      [1, 1800], [2, 2500], [3, 1800], [10, 500], [9, 500], [999, 1800], [333_333, 1800], [123_457, 1200],
      [12_345, 250], [12_345, 1], [99_999_999, 2800], [5_000_000, 1800], [9_999_999_999_999, 2800], [9_999_999_999_999, 1],
      [7, 10_000], [1_234_567_891, 1250],
    ];
    for (let i = 0; i < 40; i++) cases.push([Math.floor(Math.random() * 5_000_000_000) + 1, [100, 250, 500, 1200, 1800, 2800][i % 6]!]);
    for (const [base, bps] of cases) {
      const row = await createAdditionalWork(t.db, t.workspaceId, project.id, { description: `c-${base}-${bps}`, amount: base, gstEnabled: true, gstRateBps: bps });
      expect(row.gst_paise, `base=${base} bps=${bps}`).toBe(calcGstPaise(base, bps));
      expect(row.total_paise).toBe(base + calcGstPaise(base, bps));
    }
  });

  it('GST disabled stores zero and a zero rate', async () => {
    const project = await createProject(t.db, t.workspaceId, parseProject({ name: 'NoGst' }));
    const aw = await createAdditionalWork(t.db, t.workspaceId, project.id, parseAw({ amount: '30000' }));
    expect(aw).toMatchObject({ gst_enabled: false, gst_rate_bps: 0, gst_paise: 0, total_paise: rupees(30000) });
  });

  it('rejects GST enabled with no rate and a rate with GST disabled at the database level', async () => {
    const project = await createProject(t.db, t.workspaceId, parseProject({ name: 'BadGst' }));
    const bad = await t.db.from('additional_work').insert({ workspace_id: t.workspaceId, project_id: project.id, description: 'x', base_paise: 100, gst_enabled: true, gst_rate_bps: 0 });
    expect(bad.error?.code).toBe('23514');
    const bad2 = await t.db.from('additional_work').insert({ workspace_id: t.workspaceId, project_id: project.id, description: 'x', base_paise: 100, gst_enabled: false, gst_rate_bps: 1800 });
    expect(bad2.error?.code).toBe('23514');
  });
});

describe('project valuation (spec example) and live recalculation', () => {
  let projectId: string;

  it('₹5,00,000 + 18% GST finalised value; proposal kept separate', async () => {
    const p = await createProject(t.db, t.workspaceId, parseProject({ name: 'Villa', proposal: '4,50,000', finalised: '5,00,000', gstEnabled: true, gstRateBps: 1800 }));
    projectId = p.id;
    const f = (await getProjectFinancials(t.db, projectId))!;
    expect(f.proposal_paise).toBe(rupees(450000));
    expect(f.finalised_base_paise).toBe(rupees(500000));
    expect(f.finalised_gst_paise).toBe(rupees(90000));
    expect(f.finalised_total_paise).toBe(rupees(590000));
    expect(f.total_value_paise).toBe(rupees(590000)); // proposal NOT added
  });

  it('adding, editing and deleting additional work updates the total each time', async () => {
    const total = async () => (await getProjectFinancials(t.db, projectId))!.total_value_paise;
    const a1 = await createAdditionalWork(t.db, t.workspaceId, projectId, parseAw({ description: 'Extra wardrobe', amount: '25000', gstEnabled: true, gstRateBps: 1800 }));
    expect(await total()).toBe(rupees(590000 + 29500));
    const a2 = await createAdditionalWork(t.db, t.workspaceId, projectId, parseAw({ description: 'Electrical', amount: '15000', gstEnabled: true, gstRateBps: 1800 }));
    expect(await total()).toBe(rupees(637200)); // spec example total
    const a3 = await createAdditionalWork(t.db, t.workspaceId, projectId, parseAw({ description: 'Ceiling', amount: '30000' }));
    expect(await total()).toBe(rupees(637200 + 30000));

    await updateAdditionalWork(t.db, a1.id, parseAw({ description: 'Extra wardrobe', amount: '40000', gstEnabled: true, gstRateBps: 1800 }), a1.row_version);
    expect(await total()).toBe(rupees(637200 + 30000 - 29500 + 47200));

    await deleteAdditionalWork(t.db, a2.id, t.userId);
    expect(await total()).toBe(rupees(637200 + 30000 - 29500 + 47200 - 17700));
    const remaining = await listAdditionalWork(t.db, projectId);
    expect(remaining.map((r) => r.id).sort()).toEqual([a1.id, a3.id].sort());

    // the DB view agrees with the TypeScript engine
    const f = (await getProjectFinancials(t.db, projectId))!;
    const ts = computeProjectValuation({
      proposalPaise: f.proposal_paise,
      finalisedBasePaise: f.finalised_base_paise,
      finalisedGstEnabled: f.gst_enabled,
      finalisedGstRateBps: f.gst_rate_bps,
      additionalWork: remaining.map((r) => ({ basePaise: r.base_paise, gstEnabled: r.gst_enabled, gstRateBps: r.gst_rate_bps })),
    });
    expect(f.total_value_paise).toBe(ts.totalProjectValuePaise);
    expect(f.additional_gst_paise).toBe(ts.additionalGstPaise);
    expect(f.additional_count).toBe(2);
  });

  it('a soft-deleted entry stays in the audit trail and cannot be edited again', async () => {
    const aw = await createAdditionalWork(t.db, t.workspaceId, projectId, parseAw({ description: 'Temp', amount: '100' }));
    await deleteAdditionalWork(t.db, aw.id, t.userId);
    const row = await t.db.from('additional_work').select('deleted_at, deleted_by').eq('id', aw.id).single();
    expect(row.data?.deleted_at).not.toBeNull();
    expect(row.data?.deleted_by).toBe(t.userId);
    await expect(deleteAdditionalWork(t.db, aw.id, t.userId)).rejects.toBeInstanceOf(ServiceError);
    const edit = await t.db.from('additional_work').update({ description: 'zombie' }).eq('id', aw.id).select();
    expect(edit.error).not.toBeNull();
    const audit = await t.db.from('audit_logs').select('action').eq('record_id', aw.id);
    expect(audit.data?.map((a) => a.action).sort()).toEqual(['INSERT', 'UPDATE']);
  });

  it('GST snapshot: changing configured rates later never changes historical valuations', async () => {
    const before = (await getProjectFinancials(t.db, projectId))!.total_value_paise;
    await t.db.from('gst_rates').update({ rate_bps: 2000, label: '20%' }).eq('rate_bps', 1800);
    await t.db.from('gst_rates').delete().eq('rate_bps', 2000);
    const after = (await getProjectFinancials(t.db, projectId))!.total_value_paise;
    expect(after).toBe(before);
  });

  it('editing the project changes the valuation; the client cannot be changed', async () => {
    const row = (await t.db.from('projects').select('*').eq('id', projectId).single()).data!;
    const updated = await updateProject(t.db, projectId, parseProject({ name: 'Villa', proposal: '4,50,000', finalised: '6,00,000', gstEnabled: true, gstRateBps: 1800 }), row.row_version);
    expect(updated.finalised_gst_paise).toBe(rupees(108000));
    const move = await t.db.from('projects').update({ client_id: uuid() }).eq('id', projectId);
    expect(move.error).not.toBeNull();
  });
});

describe('income, expenses, voiding and the financial summary', () => {
  let projectId: string;
  let vendorId: string;
  const summary = async () => {
    const f = (await getProjectFinancials(t.db, projectId))!;
    return computeFinancialSummary({ totalProjectValuePaise: f.total_value_paise, incomePaise: f.income_paise, expensePaise: f.expense_paise });
  };

  beforeAll(async () => {
    const p = await createProject(t.db, t.workspaceId, parseProject({ name: 'Summary project', finalised: '10,00,000' }));
    projectId = p.id;
    vendorId = (await createVendor(t.db, t.workspaceId, vendorSchema().parse({ name: 'Ravi Carpentry', contactNumber: '', category: 'Carpenter', address: '' }))).id;
  });

  const income = (amount: string, paidOn = '2026-12-01') => incomeSchema.parse({ clientId, projectId, paidOn, amount, note: '' });
  const expense = (o: Record<string, unknown>) =>
    expenseSchema.parse({ payeeMode: 'vendor', vendorId, payeeName: '', projectId, paidOn: '2026-12-02', amount: '1000', purpose: 'Work', note: '', ...o });

  it('reproduces the spec example: 60% income, 35% expenses, 40% pending, 25% balance', async () => {
    await createIncome(t.db, t.workspaceId, income('2,00,000', '2026-10-01'));
    await createIncome(t.db, t.workspaceId, income('3,00,000', '2026-11-01'));
    await createIncome(t.db, t.workspaceId, income('1,00,000', '2026-12-01'));
    await createExpense(t.db, t.workspaceId, clientId, expense({ amount: '1,50,000', purpose: 'Carpenter' }));
    await createExpense(t.db, t.workspaceId, clientId, expense({ payeeMode: 'manual', vendorId: '', payeeName: 'Local tempo driver', amount: '2,00,000', purpose: 'Material purchase' }));
    const s = await summary();
    expect(s).toMatchObject({ totalProjectValuePaise: rupees(1000000), incomePaise: rupees(600000), incomePercent: 60, expensePaise: rupees(350000), expensePercent: 35, pendingPaise: rupees(400000), pendingPercent: 40, cashBalancePaise: rupees(250000), balancePercent: 25 });
  });

  it('editing an income and an expense recalculates immediately', async () => {
    const inc = (await t.db.from('transactions').select('*').eq('project_id', projectId).eq('kind', 'income').eq('amount_paise', rupees(100000)).single()).data!;
    await updateIncome(t.db, inc.id, income('2,00,000', '2026-12-01'), inc.row_version);
    expect((await summary()).incomePercent).toBe(70);
    const exp = (await t.db.from('transactions').select('*').eq('project_id', projectId).eq('kind', 'expense').eq('amount_paise', rupees(150000)).single()).data!;
    await updateExpense(t.db, exp.id, expense({ amount: '1,00,000', purpose: 'Carpenter' }), exp.row_version);
    expect((await summary()).expensePercent).toBe(30);
  });

  it('voiding removes an entry from every total but keeps it in history', async () => {
    const before = await summary();
    const inc = (await t.db.from('transactions').select('*').eq('project_id', projectId).eq('kind', 'income').eq('amount_paise', rupees(200000)).limit(1)).data![0]!;
    const voided = await voidTransaction(t.db, inc.id, t.userId, 'entered twice');
    expect(voided.voided_at).not.toBeNull();
    expect(voided.void_reason).toBe('entered twice');
    const after = await summary();
    expect(after.incomePaise).toBe(before.incomePaise - rupees(200000));
    const stillThere = await t.db.from('transactions').select('id, amount_paise').eq('id', inc.id).single();
    expect(stillThere.data?.amount_paise).toBe(rupees(200000));
    // a voided transaction is frozen
    const edit = await t.db.from('transactions').update({ amount_paise: 5 }).eq('id', inc.id).select();
    expect(edit.error).not.toBeNull();
    await expect(voidTransaction(t.db, inc.id, t.userId, null)).rejects.toBeInstanceOf(ServiceError);
  });

  it('shows over-collection, over-spend and negative balance without capping', async () => {
    const p = await createProject(t.db, t.workspaceId, parseProject({ name: 'Edge project', finalised: '1,00,000' }));
    await createIncome(t.db, t.workspaceId, incomeSchema.parse({ clientId, projectId: p.id, paidOn: '2026-12-01', amount: '1,25,000', note: '' }));
    await createExpense(t.db, t.workspaceId, clientId, expenseSchema.parse({ payeeMode: 'manual', vendorId: '', payeeName: 'X', projectId: p.id, paidOn: '2026-12-01', amount: '1,50,000', purpose: 'Spend', note: '' }));
    const f = (await getProjectFinancials(t.db, p.id))!;
    const s = computeFinancialSummary({ totalProjectValuePaise: f.total_value_paise, incomePaise: f.income_paise, expensePaise: f.expense_paise });
    expect(s.incomePercent).toBe(125);
    expect(s.isOverCollected).toBe(true);
    expect(s.expensePercent).toBe(150);
    expect(s.cashBalancePaise).toBe(-rupees(25000));
    expect(s.isNegativeBalance).toBe(true);
  });

  it('a project with no value reports null percentages instead of dividing by zero', async () => {
    const p = await createProject(t.db, t.workspaceId, parseProject({ name: 'Unvalued' }));
    await createIncome(t.db, t.workspaceId, incomeSchema.parse({ clientId, projectId: p.id, paidOn: '2026-12-01', amount: '5000', note: '' }));
    const f = (await getProjectFinancials(t.db, p.id))!;
    expect(f.total_value_paise).toBe(0);
    expect(computeFinancialSummary({ totalProjectValuePaise: 0, incomePaise: f.income_paise, expensePaise: 0 }).incomePercent).toBeNull();
  });

  it('transaction integrity rules are enforced by the database itself', async () => {
    const base = { workspace_id: t.workspaceId, project_id: projectId, client_id: clientId, paid_on: '2026-12-01', amount_paise: 100 };
    // expense needs exactly one of vendor / manual payee, plus a purpose
    expect((await t.db.from('transactions').insert({ ...base, kind: 'expense', purpose: 'x' })).error?.code).toBe('23514');
    expect((await t.db.from('transactions').insert({ ...base, kind: 'expense', purpose: 'x', vendor_id: vendorId, payee_name: 'both' })).error?.code).toBe('23514');
    expect((await t.db.from('transactions').insert({ ...base, kind: 'expense', payee_name: 'p' })).error?.code).toBe('23514');
    // income must not carry a vendor
    expect((await t.db.from('transactions').insert({ ...base, kind: 'income', vendor_id: vendorId })).error?.code).toBe('23514');
    // amounts must be positive, dates sane
    expect((await t.db.from('transactions').insert({ ...base, kind: 'income', amount_paise: 0 })).error?.code).toBe('23514');
    expect((await t.db.from('transactions').insert({ ...base, kind: 'income', amount_paise: -5 })).error?.code).toBe('23514');
    expect((await t.db.from('transactions').insert({ ...base, kind: 'income', paid_on: '1999-01-01' })).error?.code).toBe('23514');
    // the client is always derived from the project, whatever the caller sends
    const other = await createClient(t.db, t.workspaceId, clientSchema({ requireContact: false }).parse({ name: 'Other', mapsUrl: '', manualLocation: '', contactNumber: '' }));
    const ok = await t.db.from('transactions').insert({ ...base, client_id: other.id, kind: 'income' }).select().single();
    expect(ok.data?.client_id).toBe(clientId);
    // kind is immutable
    expect((await t.db.from('transactions').update({ kind: 'expense' }).eq('id', ok.data!.id)).error).not.toBeNull();
  });

  it('a vendor used by expenses cannot be deleted; archiving keeps history intact', async () => {
    const { deleteVendor, setVendorArchived } = await import('@/services/vendors');
    await expect(deleteVendor(t.db, vendorId)).rejects.toMatchObject({ code: 'in_use' });
    await setVendorArchived(t.db, vendorId, true);
    const exp = await t.db.from('transactions').select('id, vendor_id, vendors(name)').eq('vendor_id', vendorId).limit(1);
    expect(exp.data?.length).toBe(1);
    await setVendorArchived(t.db, vendorId, false);
  });

  it('every mutation is recorded in the audit log with the acting user', async () => {
    const logs = await t.db.from('audit_logs').select('table_name, action, actor_id').eq('table_name', 'transactions');
    expect(logs.data?.length).toBeGreaterThan(5);
    expect(logs.data?.every((l) => l.actor_id === t.userId)).toBe(true);
    expect(new Set(logs.data?.map((l) => l.action))).toContain('UPDATE');
  });
});
