import { describe, expect, it } from 'vitest';
import {
  additionalWorkSchema,
  clientSchema,
  expenseSchema,
  gstRateSchema,
  incomeSchema,
  loginSchema,
  projectSchema,
  vendorSchema,
} from '@/lib/validations/schemas';

const uuid = '3f8e6c1a-1b7d-4c1e-9f3a-5a2b9d8c7e61';
const uuid2 = '9a0c1d2e-3f40-4a5b-8c6d-7e8f90a1b2c3';

describe('clientSchema', () => {
  const schema = clientSchema({ requireContact: true });
  it('accepts a complete client and keeps the phone number as text', () => {
    const r = schema.parse({ name: '  Asha Menon ', mapsUrl: 'https://maps.app.goo.gl/abc123', manualLocation: ' 12 MG Road, Kochi ', contactNumber: '+91  98765 43210' });
    expect(r).toMatchObject({ name: 'Asha Menon', mapsUrl: 'https://maps.app.goo.gl/abc123', manualLocation: '12 MG Road, Kochi', contactNumber: '+91 98765 43210' });
    expect(typeof r.contactNumber).toBe('string');
  });
  it('keeps leading zeros in phone numbers', () => {
    expect(schema.parse({ name: 'X', mapsUrl: '', manualLocation: '', contactNumber: '0484 2345678' }).contactNumber).toBe('0484 2345678');
  });
  it('requires name and contact (default rule)', () => {
    const r = schema.safeParse({ name: '', mapsUrl: '', manualLocation: '', contactNumber: '' });
    expect(r.success).toBe(false);
    const paths = r.error?.issues.map((i) => i.path[0]);
    expect(paths).toContain('name');
    expect(paths).toContain('contactNumber');
  });
  it('lets contact be optional when the workspace rule says so', () => {
    const r = clientSchema({ requireContact: false }).parse({ name: 'X', mapsUrl: '', manualLocation: '', contactNumber: '' });
    expect(r.contactNumber).toBeNull();
  });
  it('maps URL and manual location are independent and both optional', () => {
    expect(schema.parse({ name: 'X', mapsUrl: '', manualLocation: 'Somewhere', contactNumber: '9876543210' })).toMatchObject({ mapsUrl: null, manualLocation: 'Somewhere' });
    expect(schema.parse({ name: 'X', mapsUrl: 'https://maps.app.goo.gl/q1', manualLocation: '', contactNumber: '9876543210' })).toMatchObject({ mapsUrl: 'https://maps.app.goo.gl/q1', manualLocation: null });
  });
  it('rejects non-maps URLs and malformed numbers', () => {
    expect(schema.safeParse({ name: 'X', mapsUrl: 'https://example.com', manualLocation: '', contactNumber: '9876543210' }).success).toBe(false);
    expect(schema.safeParse({ name: 'X', mapsUrl: '', manualLocation: '', contactNumber: 'call me' }).success).toBe(false);
    expect(schema.safeParse({ name: 'X', mapsUrl: '', manualLocation: '', contactNumber: '123' }).success).toBe(false);
  });
});

describe('projectSchema', () => {
  const valid = { clientId: uuid, name: 'Villa interiors', projectTypeId: uuid2, status: 'active', proposal: '4,50,000', finalised: '5,00,000', gstEnabled: true, gstRateBps: 1800 } as const;
  it('converts rupee text to integer paise and keeps proposal separate from finalised', () => {
    const r = projectSchema.parse(valid);
    expect(r.proposal).toBe(45_000_000);
    expect(r.finalised).toBe(50_000_000);
    expect(r.gstRateBps).toBe(1800);
  });
  it('forces the rate to 0 when GST is off', () => {
    expect(projectSchema.parse({ ...valid, gstEnabled: false, gstRateBps: 1800 }).gstRateBps).toBe(0);
  });
  it('requires a rate when GST is on', () => {
    expect(projectSchema.safeParse({ ...valid, gstRateBps: 0 }).success).toBe(false);
  });
  it('allows empty proposal/finalised (not yet quoted/agreed)', () => {
    const r = projectSchema.parse({ ...valid, proposal: '', finalised: '', gstEnabled: false, gstRateBps: 0 });
    expect(r.proposal).toBe(0);
    expect(r.finalised).toBe(0);
  });
  it('rejects bad names, amounts, ids', () => {
    expect(projectSchema.safeParse({ ...valid, name: '  ' }).success).toBe(false);
    expect(projectSchema.safeParse({ ...valid, finalised: '12.345' }).success).toBe(false);
    expect(projectSchema.safeParse({ ...valid, finalised: '-1' }).success).toBe(false);
    expect(projectSchema.safeParse({ ...valid, clientId: 'nope' }).success).toBe(false);
    expect(projectSchema.safeParse({ ...valid, status: 'weird' }).success).toBe(false);
  });
});

describe('additionalWorkSchema', () => {
  it('validates amount > 0 and GST', () => {
    expect(additionalWorkSchema.parse({ description: 'Extra wardrobe', amount: '25000', gstEnabled: true, gstRateBps: 1800 })).toMatchObject({ amount: 2_500_000, gstRateBps: 1800 });
    expect(additionalWorkSchema.safeParse({ description: 'x', amount: '0', gstEnabled: false, gstRateBps: 0 }).success).toBe(false);
    expect(additionalWorkSchema.safeParse({ description: '', amount: '10', gstEnabled: false, gstRateBps: 0 }).success).toBe(false);
    expect(additionalWorkSchema.safeParse({ description: 'x', amount: '', gstEnabled: false, gstRateBps: 0 }).success).toBe(false);
  });
});

describe('incomeSchema', () => {
  const valid = { clientId: uuid, projectId: uuid2, paidOn: '2026-12-01', amount: '1,00,000', note: ' advance ' };
  it('parses a valid payment', () => {
    expect(incomeSchema.parse(valid)).toMatchObject({ amount: 10_000_000, note: 'advance', paidOn: '2026-12-01' });
  });
  it('rejects impossible dates, zero amounts and missing project', () => {
    expect(incomeSchema.safeParse({ ...valid, paidOn: '2026-02-30' }).success).toBe(false);
    expect(incomeSchema.safeParse({ ...valid, paidOn: '' }).success).toBe(false);
    expect(incomeSchema.safeParse({ ...valid, amount: '0' }).success).toBe(false);
    expect(incomeSchema.safeParse({ ...valid, projectId: '' }).success).toBe(false);
  });
});

describe('expenseSchema', () => {
  const valid = { payeeMode: 'vendor', vendorId: uuid, payeeName: '', projectId: uuid2, paidOn: '2026-12-01', amount: '12000', purpose: 'Carpenter advance', note: '' } as const;
  it('vendor mode keeps the vendor and drops the manual name', () => {
    const r = expenseSchema.parse({ ...valid, payeeName: 'ignored' });
    expect(r.vendorId).toBe(uuid);
    expect(r.payeeName).toBeNull();
  });
  it('manual mode keeps the name and drops the vendor', () => {
    const r = expenseSchema.parse({ ...valid, payeeMode: 'manual', vendorId: '', payeeName: ' Ravi (auto) ' });
    expect(r.vendorId).toBeNull();
    expect(r.payeeName).toBe('Ravi (auto)');
  });
  it('requires a vendor in vendor mode, a name in manual mode, and a purpose', () => {
    expect(expenseSchema.safeParse({ ...valid, vendorId: '' }).success).toBe(false);
    expect(expenseSchema.safeParse({ ...valid, payeeMode: 'manual', payeeName: ' ' }).success).toBe(false);
    expect(expenseSchema.safeParse({ ...valid, purpose: '' }).success).toBe(false);
  });
});

describe('vendorSchema / gstRateSchema / loginSchema', () => {
  it('validates vendors', () => {
    const s = vendorSchema();
    expect(s.parse({ name: 'Ravi Carpentry', contactNumber: '', category: 'Carpenter', address: '' })).toMatchObject({ contactNumber: null, address: null });
    expect(s.safeParse({ name: 'X', contactNumber: '', category: 'Astronaut', address: '' }).success).toBe(false);
  });
  it('parses GST percentages into basis points', () => {
    expect(gstRateSchema.parse({ percent: '2.5' }).percent).toBe(250);
    expect(gstRateSchema.safeParse({ percent: '0' }).success).toBe(false);
    expect(gstRateSchema.safeParse({ percent: 'x' }).success).toBe(false);
  });
  it('validates login', () => {
    expect(loginSchema.safeParse({ email: 'a@b.co', password: 'x' }).success).toBe(true);
    expect(loginSchema.safeParse({ email: 'nope', password: 'x' }).success).toBe(false);
    expect(loginSchema.safeParse({ email: 'a@b.co', password: '' }).success).toBe(false);
  });
});
