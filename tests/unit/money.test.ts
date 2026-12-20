import { describe, expect, it } from 'vitest';
import { divRound, paiseToInputString, parseRupeesToPaise, sumPaise, MAX_PAISE } from '@/lib/financial/money';

describe('parseRupeesToPaise', () => {
  it.each([
    ['500000', 50_000_000],
    ['5,00,000', 50_000_000],
    ['₹ 5,00,000', 50_000_000],
    ['25000.5', 2_500_050],
    ['25000.50', 2_500_050],
    ['0.01', 1],
    ['0', 0],
    ['1,23,45,678.99', 1_234_567_899],
    ['Rs. 100', 10_000],
  ])('parses %s → %i paise', (input, expected) => {
    expect(parseRupeesToPaise(input)).toBe(expected);
  });

  it.each(['', 'abc', '-5', '1e3', '12.345', '1.2.3', '₹', ',', '12,,,.', '0x10', 'NaN', 'Infinity'])('rejects %j', (input) => {
    expect(parseRupeesToPaise(input)).toBeNull();
  });

  it('rejects amounts beyond the database ceiling', () => {
    expect(parseRupeesToPaise(String(MAX_PAISE / 100))).toBe(MAX_PAISE);
    expect(parseRupeesToPaise(String(MAX_PAISE / 100 + 1))).toBeNull();
  });

  it('never goes through floating point (0.07 and 1.15 are classic float traps)', () => {
    expect(parseRupeesToPaise('0.07')).toBe(7);
    expect(parseRupeesToPaise('1.15')).toBe(115);
    expect(parseRupeesToPaise('8.2')).toBe(820);
  });
});

describe('paiseToInputString', () => {
  it.each([
    [50_000_000, '500000'],
    [2_500_050, '25000.50'],
    [5, '0.05'],
    [0, '0'],
  ])('%i → %s', (p, s) => expect(paiseToInputString(p)).toBe(s));

  it('round-trips with parseRupeesToPaise', () => {
    for (const p of [1, 99, 100, 101, 123_456_789, 999_999_999_999]) {
      expect(parseRupeesToPaise(paiseToInputString(p))).toBe(p);
    }
  });

  it('rejects non-integers', () => {
    expect(() => paiseToInputString(10.5)).toThrow(RangeError);
  });
});

describe('divRound', () => {
  it('rounds half away from zero', () => {
    expect(divRound(5n, 2n)).toBe(3n);
    expect(divRound(-5n, 2n)).toBe(-3n);
    expect(divRound(4n, 3n)).toBe(1n);
    expect(divRound(7n, 3n)).toBe(2n);
    expect(divRound(-7n, 3n)).toBe(-2n);
    expect(divRound(0n, 5n)).toBe(0n);
  });
  it('throws on zero denominator', () => {
    expect(() => divRound(1n, 0n)).toThrow();
  });
});

describe('sumPaise', () => {
  it('sums exactly', () => {
    expect(sumPaise([1, 2, 3])).toBe(6);
    expect(sumPaise([])).toBe(0);
  });
  it('refuses precision loss', () => {
    expect(() => sumPaise([Number.MAX_SAFE_INTEGER, Number.MAX_SAFE_INTEGER])).toThrow(RangeError);
    expect(() => sumPaise([0.5])).toThrow(RangeError);
  });
});
