import { describe, expect, it } from 'vitest';
import { computeFinancialSummary, percentOf } from '@/lib/financial/summary';

const rupees = (n: number) => n * 100;

describe('computeFinancialSummary', () => {
  it('spec example: ₹10,00,000 project', () => {
    const s = computeFinancialSummary({
      totalProjectValuePaise: rupees(1_000_000),
      incomePaise: rupees(600_000),
      expensePaise: rupees(350_000),
    });
    expect(s.incomePercent).toBe(60);
    expect(s.expensePercent).toBe(35);
    expect(s.pendingPaise).toBe(rupees(400_000));
    expect(s.pendingPercent).toBe(40);
    expect(s.cashBalancePaise).toBe(rupees(250_000));
    expect(s.balancePercent).toBe(25);
    expect(s.isOverCollected).toBe(false);
    expect(s.isNegativeBalance).toBe(false);
  });

  it('income % and expense % use the project value as denominator independently', () => {
    const s = computeFinancialSummary({ totalProjectValuePaise: 1_000, incomePaise: 100, expensePaise: 800 });
    expect(s.incomePercent).toBe(10); // not 100/800
    expect(s.expensePercent).toBe(80); // not 800/100
  });

  it('zero project value → percentages unavailable (null), amounts still reported, no NaN/Infinity', () => {
    const s = computeFinancialSummary({ totalProjectValuePaise: 0, incomePaise: 5_000, expensePaise: 2_000 });
    expect(s.incomePercent).toBeNull();
    expect(s.expensePercent).toBeNull();
    expect(s.pendingPercent).toBeNull();
    expect(s.balancePercent).toBeNull();
    expect(s.hasValue).toBe(false);
    expect(s.cashBalancePaise).toBe(3_000);
    expect(s.pendingPaise).toBe(-5_000);
  });

  it('over-collection is shown above 100% and identified separately (never capped)', () => {
    const s = computeFinancialSummary({ totalProjectValuePaise: 100_000, incomePaise: 125_000, expensePaise: 0 });
    expect(s.incomePercent).toBe(125);
    expect(s.isOverCollected).toBe(true);
    expect(s.overCollectedPaise).toBe(25_000);
    expect(s.pendingPaise).toBe(-25_000);
    expect(s.pendingPercent).toBe(-25);
  });

  it('exactly collected → 100%, not over-collected', () => {
    const s = computeFinancialSummary({ totalProjectValuePaise: 100_000, incomePaise: 100_000, expensePaise: 0 });
    expect(s.incomePercent).toBe(100);
    expect(s.isOverCollected).toBe(false);
    expect(s.pendingPaise).toBe(0);
  });

  it('expenses above project value show above 100%', () => {
    const s = computeFinancialSummary({ totalProjectValuePaise: 100_000, incomePaise: 100_000, expensePaise: 150_000 });
    expect(s.expensePercent).toBe(150);
    expect(s.isOverSpent).toBe(true);
  });

  it('negative cash balance is preserved with a negative percentage', () => {
    const s = computeFinancialSummary({ totalProjectValuePaise: 1_000_000, incomePaise: 200_000, expensePaise: 500_000 });
    expect(s.cashBalancePaise).toBe(-300_000);
    expect(s.balancePercent).toBe(-30);
    expect(s.isNegativeBalance).toBe(true);
  });

  it('nothing recorded yet', () => {
    const s = computeFinancialSummary({ totalProjectValuePaise: 1_000_000, incomePaise: 0, expensePaise: 0 });
    expect(s.incomePercent).toBe(0);
    expect(s.expensePercent).toBe(0);
    expect(s.pendingPercent).toBe(100);
    expect(s.cashBalancePaise).toBe(0);
  });

  it('identities hold: income% + pending% = 100%, balance = income − expense', () => {
    for (const [total, inc, exp] of [
      [63_720_000, 20_000_000, 11_111_111],
      [1_000_003, 333_333, 777_777],
      [999_999_999_999, 123_456_789, 987_654_321],
    ] as const) {
      const s = computeFinancialSummary({ totalProjectValuePaise: total, incomePaise: inc, expensePaise: exp });
      expect((s.incomePercent ?? 0) + (s.pendingPercent ?? 0)).toBeCloseTo(100, 1);
      expect(s.cashBalancePaise).toBe(inc - exp);
      expect(s.pendingPaise).toBe(total - inc);
    }
  });
});

describe('percentOf', () => {
  it.each([
    [1, 3, 33.33],
    [2, 3, 66.67],
    [1, 8, 12.5],
    [1, 200_000, 0],
    [1, 20_000, 0.01],
    [0, 5, 0],
    [-1, 8, -12.5],
  ])('%i of %i = %f%%', (part, total, expected) => expect(percentOf(part, total)).toBe(expected));

  it('is null (unavailable) for zero or negative totals', () => {
    expect(percentOf(10, 0)).toBeNull();
    expect(percentOf(10, -5)).toBeNull();
  });

  it('stays exact where float multiplication would overflow 2^53', () => {
    expect(percentOf(9_000_000_000_000, 10_000_000_000_000)).toBe(90);
  });
});
