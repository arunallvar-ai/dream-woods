import { describe, expect, it } from 'vitest';
import { formatINR, formatINRCompact, formatPercent } from '@/lib/formatters/currency';
import { formatDate, formatMonth, greetingFor, isValidISODate, todayISO } from '@/lib/formatters/date';

describe('formatINR (Indian digit grouping)', () => {
  it.each([
    [50_000_000, '₹5,00,000'],
    [59_000_000, '₹5,90,000'],
    [63_720_000, '₹6,37,200'],
    [100_000_000_000, '₹1,00,00,00,000'],
    [1_000_000_000, '₹1,00,00,000'],
    [0, '₹0'],
    [2_500_050, '₹25,000.50'],
    [5, '₹0.05'],
    [-30_000_000, '−₹3,00,000'],
    [-150, '−₹1.50'],
  ])('%i → %s', (paise, text) => {
    expect(formatINR(paise).replace(/\u00a0/g, ' ')).toBe(text);
  });
});

describe('formatINRCompact', () => {
  it.each([
    [50_000_000, '₹5L'],
    [1_250_000_000, '₹1.25Cr'],
    [4_500_000, '₹45K'],
    [50_000, '₹500'],
    [-50_000_000, '−₹5L'],
  ])('%i → %s', (p, s) => expect(formatINRCompact(p)).toBe(s));
});

describe('formatPercent', () => {
  it.each([
    [60, '60%'],
    [33.33, '33.33%'],
    [12.5, '12.5%'],
    [125, '125%'],
    [-30, '−30%'],
    [0, '0%'],
    [null, '—'],
  ])('%s → %s', (v, s) => expect(formatPercent(v as number | null)).toBe(s));
});

describe('date helpers', () => {
  it('formats ISO dates without time-zone drift', () => {
    expect(formatDate('2026-12-01')).toBe('01 Dec 2026');
    expect(formatDate('2026-01-31')).toBe('31 Jan 2026');
    expect(formatDate('2026-03-15T23:59:59Z')).toBe('15 Mar 2026');
    expect(formatDate('garbage')).toBe('garbage');
    expect(formatMonth('2026-12-01')).toBe('Dec 2026');
  });
  it('validates real calendar dates', () => {
    expect(isValidISODate('2026-02-28')).toBe(true);
    expect(isValidISODate('2028-02-29')).toBe(true);
    expect(isValidISODate('2026-02-29')).toBe(false);
    expect(isValidISODate('2026-13-01')).toBe(false);
    expect(isValidISODate('26-01-01')).toBe(false);
    expect(isValidISODate('')).toBe(false);
  });
  it('uses the Asia/Kolkata business day', () => {
    // 20:00 UTC on 31 Dec is already 1 Jan in India (UTC+5:30)
    expect(todayISO(new Date('2026-12-31T20:00:00Z'))).toBe('2027-01-01');
    expect(todayISO(new Date('2026-12-31T10:00:00Z'))).toBe('2026-12-31');
  });
  it('greets by IST hour', () => {
    expect(greetingFor(new Date('2026-12-20T03:00:00Z'))).toBe('Good morning'); // 08:30 IST
    expect(greetingFor(new Date('2026-12-20T08:00:00Z'))).toBe('Good afternoon'); // 13:30 IST
    expect(greetingFor(new Date('2026-12-20T14:00:00Z'))).toBe('Good evening'); // 19:30 IST
  });
});
