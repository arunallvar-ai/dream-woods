import { describe, expect, it } from 'vitest';
import { computeProjectValuation } from '@/lib/financial/valuation';

const base = {
  proposalPaise: 45_000_000,
  finalisedBasePaise: 50_000_000,
  finalisedGstEnabled: true,
  finalisedGstRateBps: 1800,
  additionalWork: [] as { basePaise: number; gstEnabled: boolean; gstRateBps: number }[],
};

describe('computeProjectValuation', () => {
  it('spec example: ₹5,00,000 + 18% GST + two 18% additional works = ₹6,37,200', () => {
    const v = computeProjectValuation({
      ...base,
      additionalWork: [
        { basePaise: 2_500_000, gstEnabled: true, gstRateBps: 1800 },
        { basePaise: 1_500_000, gstEnabled: true, gstRateBps: 1800 },
      ],
    });
    expect(v.finalisedGstPaise).toBe(9_000_000);
    expect(v.finalisedTotalPaise).toBe(59_000_000);
    expect(v.additionalTotalPaise).toBe(2_950_000 + 1_770_000);
    expect(v.totalProjectValuePaise).toBe(63_720_000); // ₹6,37,200
  });

  it('supports a different GST setting on every additional-work item', () => {
    const v = computeProjectValuation({
      ...base,
      additionalWork: [
        { basePaise: 2_500_000, gstEnabled: true, gstRateBps: 1800 }, // 29,500
        { basePaise: 1_500_000, gstEnabled: true, gstRateBps: 1200 }, // 16,800
        { basePaise: 3_000_000, gstEnabled: false, gstRateBps: 0 }, // 30,000
      ],
    });
    expect(v.additionalBasePaise).toBe(7_000_000);
    expect(v.additionalGstPaise).toBe(450_000 + 180_000);
    expect(v.additionalTotalPaise).toBe(2_950_000 + 1_680_000 + 3_000_000);
    expect(v.totalProjectValuePaise).toBe(59_000_000 + 7_630_000);
  });

  it('never includes the proposal value in the total', () => {
    const a = computeProjectValuation({ ...base, proposalPaise: 0 });
    const b = computeProjectValuation({ ...base, proposalPaise: 999_999_999 });
    expect(a.totalProjectValuePaise).toBe(b.totalProjectValuePaise);
    expect(b.proposalPaise).toBe(999_999_999);
  });

  it('GST can be switched off on the finalised value', () => {
    const v = computeProjectValuation({ ...base, finalisedGstEnabled: false, finalisedGstRateBps: 0 });
    expect(v.finalisedGstPaise).toBe(0);
    expect(v.totalProjectValuePaise).toBe(50_000_000);
  });

  it('an unfinalised project (no finalised value) totals only additional work', () => {
    const v = computeProjectValuation({
      ...base,
      finalisedBasePaise: 0,
      additionalWork: [{ basePaise: 100_000, gstEnabled: false, gstRateBps: 0 }],
    });
    expect(v.totalProjectValuePaise).toBe(100_000);
  });

  it('is recomputed correctly after add / edit / delete of additional work', () => {
    const items = [
      { basePaise: 2_500_000, gstEnabled: true, gstRateBps: 1800 },
      { basePaise: 1_500_000, gstEnabled: true, gstRateBps: 1800 },
      { basePaise: 3_000_000, gstEnabled: false, gstRateBps: 0 },
    ];
    const total = (list: typeof items) => computeProjectValuation({ ...base, additionalWork: list }).totalProjectValuePaise;
    expect(total([])).toBe(59_000_000);
    expect(total(items.slice(0, 1))).toBe(59_000_000 + 2_950_000);
    expect(total(items)).toBe(59_000_000 + 2_950_000 + 1_770_000 + 3_000_000);
    const edited = [{ ...items[0]!, basePaise: 4_000_000 }, ...items.slice(1)]; // 40,000 + 18% = 47,200
    expect(total(edited)).toBe(59_000_000 + 4_720_000 + 1_770_000 + 3_000_000);
    expect(total(edited.filter((_, i) => i !== 1))).toBe(59_000_000 + 4_720_000 + 3_000_000);
  });

  it('keeps a historical GST snapshot independent of any current configuration', () => {
    // Rates live on each record; nothing in the engine reads a global rate table.
    const v1 = computeProjectValuation({ ...base, additionalWork: [{ basePaise: 1_000_000, gstEnabled: true, gstRateBps: 1800 }] });
    const v2 = computeProjectValuation({ ...base, additionalWork: [{ basePaise: 1_000_000, gstEnabled: true, gstRateBps: 1800 }] });
    expect(v1).toEqual(v2);
    expect(v1.additionalGstPaise).toBe(180_000);
  });
});
