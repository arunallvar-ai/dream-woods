/**
 * Money primitives. The authoritative representation of money is an INTEGER NUMBER OF PAISE.
 * Floating-point arithmetic is never used to compute a monetary result: any multiplication that
 * could exceed 2^53 goes through BigInt.
 */

export const MAX_PAISE = 10_000_000_000_000; // ₹1,00,00,00,00,000 (matches the database CHECK constraints)

export type Paise = number;

export function assertPaise(value: number, label = 'amount'): asserts value is Paise {
  if (!Number.isSafeInteger(value)) {
    throw new RangeError(`${label} must be an integer number of paise (got ${value})`);
  }
}

/**
 * Parse a user-typed rupee amount ("5,00,000", "₹ 25000.50", "1e3" is rejected) into paise.
 * Returns null when the text is not a valid non-negative amount with at most 2 decimals.
 */
export function parseRupeesToPaise(input: string): Paise | null {
  const cleaned = input.replace(/[₹\s,]/g, '').replace(/^rs\.?/i, '');
  if (cleaned === '' || !/^\d+(\.\d{1,2})?$/.test(cleaned)) return null;
  const [whole = '0', frac = ''] = cleaned.split('.');
  const paise = BigInt(whole) * 100n + BigInt(frac.padEnd(2, '0') || '0');
  if (paise > BigInt(MAX_PAISE)) return null;
  return Number(paise);
}

/** paise → plain decimal string for an <input> ("500000.5" → "500000.50"; whole rupees have no decimals). */
export function paiseToInputString(paise: Paise): string {
  assertPaise(paise);
  const sign = paise < 0 ? '-' : '';
  const abs = Math.abs(paise);
  const whole = Math.floor(abs / 100);
  const frac = abs % 100;
  return frac === 0 ? `${sign}${whole}` : `${sign}${whole}.${String(frac).padStart(2, '0')}`;
}

/** Round-half-away-from-zero integer division on BigInt. */
export function divRound(numerator: bigint, denominator: bigint): bigint {
  if (denominator === 0n) throw new RangeError('division by zero');
  const negative = numerator < 0n !== denominator < 0n;
  const n = numerator < 0n ? -numerator : numerator;
  const d = denominator < 0n ? -denominator : denominator;
  const q = (2n * n + d) / (2n * d);
  return negative ? -q : q;
}

/** Sum integers, refusing to silently lose precision. */
export function sumPaise(values: readonly Paise[]): Paise {
  let total = 0n;
  for (const v of values) {
    assertPaise(v);
    total += BigInt(v);
  }
  const out = Number(total);
  assertPaise(out, 'sum');
  return out;
}
