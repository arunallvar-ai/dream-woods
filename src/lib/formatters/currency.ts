import type { Paise } from '@/lib/financial/money';

const inr0 = new Intl.NumberFormat('en-IN', { style: 'currency', currency: 'INR', minimumFractionDigits: 0, maximumFractionDigits: 0 });
const inr2 = new Intl.NumberFormat('en-IN', { style: 'currency', currency: 'INR', minimumFractionDigits: 2, maximumFractionDigits: 2 });
const compactFmt = new Intl.NumberFormat('en-IN', { maximumFractionDigits: 2 });

/** ₹5,00,000 — decimals are shown only when the amount has paise. Negative amounts keep their sign: −₹1,000. */
export function formatINR(paise: Paise): string {
  const negative = paise < 0;
  const abs = Math.abs(paise);
  const s = abs % 100 === 0 ? inr0.format(abs / 100) : inr2.format(abs / 100);
  return negative ? `−${s}` : s;
}

/** Compact form for chart axes: ₹5L, ₹1.2Cr, ₹45K. */
export function formatINRCompact(paise: Paise): string {
  const rupees = Math.abs(paise) / 100;
  const sign = paise < 0 ? '−' : '';
  if (rupees >= 1e7) return `${sign}₹${compactFmt.format(rupees / 1e7)}Cr`;
  if (rupees >= 1e5) return `${sign}₹${compactFmt.format(rupees / 1e5)}L`;
  if (rupees >= 1e3) return `${sign}₹${compactFmt.format(rupees / 1e3)}K`;
  return `${sign}₹${compactFmt.format(rupees)}`;
}

/** 60 → "60%", 33.33 → "33.33%", null → "—" */
export function formatPercent(value: number | null): string {
  if (value === null) return '—';
  const s = Number.isInteger(value) ? String(value) : value.toFixed(2).replace(/0+$/, '').replace(/\.$/, '');
  return `${s.replace('-', '−')}%`;
}
