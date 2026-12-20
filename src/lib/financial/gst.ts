import { assertPaise, divRound, type Paise } from './money';

/**
 * GST is applied on top of a base amount (tax-exclusive pricing):
 *   gst   = round_half_up(base × rate)        — to the nearest paisa
 *   total = base + gst
 *
 * Rates are integer BASIS POINTS (1800 = 18.00%), so 2.5%, 0.1% etc. are exact.
 * This is the same formula as the generated columns in the database:
 *   (base_paise * rate_bps + 5000) / 10000
 */

export const BPS_PER_UNIT = 10_000;

export function calcGstPaise(basePaise: Paise, rateBps: number, enabled = true): Paise {
  assertPaise(basePaise, 'base');
  if (!enabled) return 0;
  if (!Number.isInteger(rateBps) || rateBps < 0 || rateBps > BPS_PER_UNIT) {
    throw new RangeError(`GST rate must be 0–10000 basis points (got ${rateBps})`);
  }
  if (basePaise < 0) throw new RangeError('base amount cannot be negative');
  // base ≥ 0 so half-up == half-away-from-zero
  return Number(divRound(BigInt(basePaise) * BigInt(rateBps), BigInt(BPS_PER_UNIT)));
}

export interface GstBreakdown {
  basePaise: Paise;
  gstPaise: Paise;
  totalPaise: Paise;
  rateBps: number;
  enabled: boolean;
}

export function withGst(basePaise: Paise, rateBps: number, enabled: boolean): GstBreakdown {
  const gstPaise = calcGstPaise(basePaise, rateBps, enabled);
  return { basePaise, gstPaise, totalPaise: basePaise + gstPaise, rateBps: enabled ? rateBps : 0, enabled };
}

/** 1800 → "18%", 250 → "2.5%", 5 → "0.05%" */
export function formatRateBps(rateBps: number): string {
  const pct = rateBps / 100;
  return `${Number.isInteger(pct) ? pct : pct.toFixed(2).replace(/0+$/, '').replace(/\.$/, '')}%`;
}

/** "18", "2.5", "18%" → 1800, 250, 1800. Returns null if invalid / out of range (0 < x ≤ 100). */
export function parsePercentToBps(input: string): number | null {
  const cleaned = input.trim().replace(/\s*%?$/, '');
  if (!/^\d+(\.\d{1,2})?$/.test(cleaned)) return null;
  const [whole = '0', frac = ''] = cleaned.split('.');
  const bps = Number(whole) * 100 + Number(frac.padEnd(2, '0') || '0');
  return bps > 0 && bps <= BPS_PER_UNIT ? bps : null;
}
