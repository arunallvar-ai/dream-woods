import { describe, expect, it } from 'vitest';
import { calcGstPaise, formatRateBps, parsePercentToBps, withGst } from '@/lib/financial/gst';

describe('calcGstPaise', () => {
  it('matches the spec example: ₹5,00,000 @ 18% = ₹90,000', () => {
    expect(calcGstPaise(50_000_000, 1800)).toBe(9_000_000);
    expect(withGst(50_000_000, 1800, true).totalPaise).toBe(59_000_000);
  });
  it('matches the additional-work examples: ₹25,000 → ₹29,500 and ₹15,000 → ₹17,700 at 18%', () => {
    expect(withGst(2_500_000, 1800, true).totalPaise).toBe(2_950_000);
    expect(withGst(1_500_000, 1800, true).totalPaise).toBe(1_770_000);
  });
  it('is zero when GST is disabled, whatever rate is supplied', () => {
    expect(calcGstPaise(3_000_000, 1800, false)).toBe(0);
    const r = withGst(3_000_000, 1800, false);
    expect(r).toMatchObject({ gstPaise: 0, totalPaise: 3_000_000, rateBps: 0, enabled: false });
  });
  it('is zero for a zero base or a zero rate', () => {
    expect(calcGstPaise(0, 1800)).toBe(0);
    expect(calcGstPaise(1_000_000, 0)).toBe(0);
  });

  describe('rounding: half-up to the nearest paisa', () => {
    it.each([
      // base paise, rate bps, expected gst paise
      [1, 1800, 0], // 0.18 → 0
      [3, 1800, 1], // 0.54 → 1
      [2, 2500, 1], // 0.5 → 1 (half rounds up)
      [10, 500, 1], // 0.5 → 1
      [9, 500, 0], // 0.45 → 0
      [11, 500, 1], // 0.55 → 1
      [999, 1800, 180], // 179.82 → 180
      [333_333, 1800, 60_000], // 59,999.94 → 60,000
      [123_457, 1200, 14_815], // 14,814.84 → 14,815
      [99_999_999, 2800, 28_000_000], // 27,999,999.72 → 28,000,000
      [1, 10_000, 1], // 100%
      [12_345, 250, 309], // 2.5% of 123.45 = 3.08625 → 309 paise
      [12_345, 1, 1], // 0.01% of 12,345 paise = 1.2345 → 1
    ])('base %i @ %i bps → %i', (base, bps, expected) => {
      expect(calcGstPaise(base, bps)).toBe(expected);
    });
  });

  it('is exact for very large values where floating point would drift', () => {
    const base = 9_999_999_999_999; // just under the ceiling
    // 9,999,999,999,999 × 0.28 = 2,799,999,999,999.72 → 2,800,000,000,000
    expect(calcGstPaise(base, 2800)).toBe(2_800_000_000_000);
    // fractional-rate check: 9,999,999,999,999 × 0.0001 = 999,999,999.9999 → 1,000,000,000
    expect(calcGstPaise(base, 1)).toBe(1_000_000_000);
  });

  it('total is always base + gst', () => {
    for (const base of [1, 7, 100, 12_345, 5_000_000, 987_654_321]) {
      for (const bps of [0, 1, 250, 500, 1200, 1800, 2800]) {
        const r = withGst(base, bps, true);
        expect(r.totalPaise).toBe(r.basePaise + r.gstPaise);
        expect(r.gstPaise).toBeLessThanOrEqual(Math.ceil((base * bps) / 10_000));
        expect(r.gstPaise).toBeGreaterThanOrEqual(Math.floor((base * bps) / 10_000));
      }
    }
  });

  it('rejects invalid input', () => {
    expect(() => calcGstPaise(100, -1)).toThrow(RangeError);
    expect(() => calcGstPaise(100, 10_001)).toThrow(RangeError);
    expect(() => calcGstPaise(100, 18.5)).toThrow(RangeError);
    expect(() => calcGstPaise(-100, 1800)).toThrow(RangeError);
    expect(() => calcGstPaise(1.5, 1800)).toThrow(RangeError);
  });
});

describe('percent ↔ basis points', () => {
  it.each([
    ['18', 1800],
    ['18%', 1800],
    ['2.5', 250],
    ['0.05', 5],
    ['100', 10_000],
    [' 12 % ', 1200],
    ['12 %', 1200],
  ])('parses %j → %i', (s, bps) => expect(parsePercentToBps(s)).toBe(bps));

  it.each(['', '0', '-5', '101', '100.01', 'abc', '1.234', '5%%'])('rejects %j', (s) => {
    expect(parsePercentToBps(s)).toBeNull();
  });

  it.each([
    [1800, '18%'],
    [250, '2.5%'],
    [5, '0.05%'],
    [1250, '12.5%'],
    [10_000, '100%'],
  ])('formats %i → %s', (bps, s) => expect(formatRateBps(bps)).toBe(s));
});
