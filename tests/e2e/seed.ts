import { adminClient, type TestTenant } from '../helpers/stack';

/** Inserts realistic (and deliberately long-named) data straight through the admin API for layout/a11y tests. */
export async function seedWorkspace(t: TestTenant) {
  const admin = adminClient();
  const must = <T = { id: string }>(r: { data: unknown; error: { message: string } | null }, what: string): T => {
    if (r.error || r.data === null || r.data === undefined) throw new Error(`seed ${what}: ${r.error?.message}`);
    return r.data as T;
  };
  const ws = t.workspaceId;
  const types = must<{ id: string }[]>(await admin.from('project_types').select('id').eq('workspace_id', ws).limit(1), 'types');
  const client = must(
    await admin
      .from('clients')
      .insert({ workspace_id: ws, name: 'Venkataraghavan Subramaniam-Krishnamurthy Interiors & Associates', contact_number: '+91 98470 12345', maps_url: 'https://maps.app.goo.gl/AbCdEf12345', manual_location: 'Flat 12B, Ocean Pearl Residency, Marine Drive Extension Road, Ernakulam, Kerala 682031' })
      .select('id')
      .single(),
    'client',
  );
  const project = must(
    await admin
      .from('projects')
      .insert({ workspace_id: ws, client_id: client.id, project_type_id: types[0]!.id, name: 'Complete turnkey interiors for the 4BHK sea-facing penthouse including modular kitchen', proposal_paise: 9000000_00, finalised_base_paise: 1250000000, gst_enabled: true, gst_rate_bps: 1800 })
      .select('id')
      .single(),
    'project',
  );
  must(await admin.from('additional_work').insert({ workspace_id: ws, project_id: project.id, description: 'Extended false ceiling with cove lighting in the master bedroom and walk-in wardrobe', base_paise: 12345678, gst_enabled: true, gst_rate_bps: 1800 }).select('id'), 'aw');
  const vendor = must(await admin.from('vendors').insert({ workspace_id: ws, name: 'Sree Narayana Wood Works & Hardware Suppliers', category: 'Carpenter', contact_number: '+91 99950 11122', address: 'Kaloor, Kochi' }).select('id').single(), 'vendor');
  const tx = [
    { kind: 'income', amount_paise: 500000000, paid_on: '2026-10-05', note: 'Advance received via bank transfer from the client for the first milestone' },
    { kind: 'income', amount_paise: 250000000, paid_on: '2026-11-20', note: 'Second stage' },
    { kind: 'expense', amount_paise: 123456700, paid_on: '2026-11-02', vendor_id: vendor.id, purpose: 'Plywood, laminates and fittings for wardrobes' },
    { kind: 'expense', amount_paise: 4500000, paid_on: '2026-12-01', payee_name: 'Local transport operator', purpose: 'Transportation' },
  ].map((r) => ({ workspace_id: ws, project_id: project.id, client_id: client.id, ...r }));
  must(await admin.from('transactions').insert(tx).select('id'), 'transactions');
  return { clientId: client.id as string, projectId: project.id as string };
}
