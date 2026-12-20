import { assertPaise, divRound, type Paise } from './money';

/**
 * Percentage of `part` relative to `total`, to 2 decimals, using exact integer arithmetic.
 * Returns null when total ≤ 0 (undefined — rendered as "—"). Never capped at 100.
 */
export function percentOf(part: Paise, total: Paise): number | null {
  assertPaise(part, 'part');
  assertPaise(total, 'total');
  if (total <= 0) return null;
  // part/total*100 rounded to 2 dp  ==  round(part*10000/total)/100
  return Number(divRound(BigInt(part) * 10_000n, BigInt(total))) / 100;
}

export interface FinancialSummaryInput {
  totalProjectValuePaise: Paise;
  incomePaise: Paise;
  expensePaise: Paise;
}

export interface FinancialSummary {
  totalProjectValuePaise: Paise;
  incomePaise: Paise;
  /** income ÷ total value × 100 (null if the project has no value yet) */
  incomePercent: number | null;
  expensePaise: Paise;
  /** expenses ÷ total value × 100 — independent of income */
  expensePercent: number | null;
  /** total value − income. Negative when the client has paid more than the project value. */
  pendingPaise: Paise;
  pendingPercent: number | null;
  /** income − expenses. Negative when spending exceeds receipts. */
  cashBalancePaise: Paise;
  balancePercent: number | null;
  /** max(0, income − total value) — shown explicitly instead of hiding the negative pending amount */
  overCollectedPaise: Paise;
  isOverCollected: boolean;
  isOverSpent: boolean; // expenses > total value
  isNegativeBalance: boolean;
  hasValue: boolean;
}

export function computeFinancialSummary(input: FinancialSummaryInput): FinancialSummary {
  const total = input.totalProjectValuePaise;
  const income = input.incomePaise;
  const expense = input.expensePaise;
  assertPaise(total, 'total');
  assertPaise(income, 'income');
  assertPaise(expense, 'expense');
  const pendingPaise = total - income;
  const cashBalancePaise = income - expense;
  return {
    totalProjectValuePaise: total,
    incomePaise: income,
    incomePercent: percentOf(income, total),
    expensePaise: expense,
    expensePercent: percentOf(expense, total),
    pendingPaise,
    pendingPercent: percentOf(pendingPaise, total),
    cashBalancePaise,
    balancePercent: percentOf(cashBalancePaise, total),
    overCollectedPaise: Math.max(0, income - total),
    isOverCollected: total > 0 && income > total,
    isOverSpent: total > 0 && expense > total,
    isNegativeBalance: cashBalancePaise < 0,
    hasValue: total > 0,
  };
}
