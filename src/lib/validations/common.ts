import { z } from 'zod';
import { parseRupeesToPaise } from '@/lib/financial/money';
import { isValidISODate } from '@/lib/formatters/date';
import { checkGoogleMapsUrl } from './maps';

export const id = z.guid('Invalid identifier');

/** A required <select> choice: an empty value reads "Select a client", not "Invalid identifier". */
export const requiredId = (what: string) => z.guid(`Select ${what}`);

const trimmed = (max: number, label: string) =>
  z.string().trim().max(max, `${label} must be ${max} characters or fewer`);

export const requiredText = (label: string, max = 160) =>
  trimmed(max, label).min(1, `${label} is required`);

export const optionalText = (label: string, max = 500) =>
  trimmed(max, label).transform((v) => (v === '' ? null : v));

/** A rupee amount typed by a person → integer paise. Zero is allowed here. */
export const amountAllowZero = (label = 'Amount') =>
  z
    .string()
    .trim()
    .transform((v, ctx) => {
      if (v === '') return 0;
      const p = parseRupeesToPaise(v);
      if (p === null) {
        ctx.addIssue({ code: 'custom', message: `${label} must be a valid amount (up to 2 decimals, no more than ₹1,00,00,00,00,000)` });
        return z.NEVER;
      }
      return p;
    });

/** A strictly positive rupee amount → integer paise. */
export const amountPositive = (label = 'Amount') =>
  z
    .string()
    .trim()
    .min(1, `Enter the ${label.toLowerCase()}`)
    .transform((v, ctx) => {
      const p = parseRupeesToPaise(v);
      if (p === null) {
        ctx.addIssue({ code: 'custom', message: `${label} must be a valid amount (up to 2 decimals)` });
        return z.NEVER;
      }
      if (p <= 0) {
        ctx.addIssue({ code: 'custom', message: `${label} must be greater than zero` });
        return z.NEVER;
      }
      return p;
    });

export const isoDate = (label = 'Date') =>
  z
    .string()
    .min(1, `${label} is required`)
    .refine(isValidISODate, `${label} is not a valid date`)
    .refine((v) => v >= '2000-01-01' && v <= '2100-12-31', `${label} is out of range`);

const PHONE_RE = /^\+?[0-9][0-9 ()-]{5,24}$/;

/** Keeps the number as TEXT. Supports a country code ("+91 98765 43210"). */
export const phoneNumber = (opts: { required: boolean }) =>
  z
    .string()
    .trim()
    .transform((v) => v.replace(/\s+/g, ' '))
    .superRefine((v, ctx) => {
      if (v === '') {
        if (opts.required) ctx.addIssue({ code: 'custom', message: 'Contact number is required' });
        return;
      }
      const digits = v.replace(/\D/g, '');
      if (!PHONE_RE.test(v) || digits.length < 7 || digits.length > 15) {
        ctx.addIssue({ code: 'custom', message: 'Enter a valid phone number (e.g. +91 98765 43210)' });
      }
    })
    .transform((v) => (v === '' ? null : v));

export const optionalMapsUrl = z
  .string()
  .trim()
  .superRefine((v, ctx) => {
    if (v === '') return;
    const r = checkGoogleMapsUrl(v);
    if (!r.ok) ctx.addIssue({ code: 'custom', message: r.reason });
  })
  .transform((v) => (v === '' ? null : v));

/** GST fields shared by project finalisation and additional work. */
export const gstFields = {
  gstEnabled: z.boolean(),
  gstRateBps: z.number().int().min(0).max(10000),
};

export function refineGst<T extends { gstEnabled: boolean; gstRateBps: number }>(v: T, ctx: z.RefinementCtx) {
  if (v.gstEnabled && (v.gstRateBps <= 0 || v.gstRateBps > 10000)) {
    ctx.addIssue({ code: 'custom', path: ['gstRateBps'], message: 'Choose a GST percentage' });
  }
}

export function normaliseGst<T extends { gstEnabled: boolean; gstRateBps: number }>(v: T): T {
  return { ...v, gstRateBps: v.gstEnabled ? v.gstRateBps : 0 };
}
