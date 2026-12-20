import { z } from 'zod';
import {
  amountAllowZero,
  amountPositive,
  gstFields,
  id,
  isoDate,
  normaliseGst,
  optionalMapsUrl,
  optionalText,
  phoneNumber,
  refineGst,
  requiredId,
  requiredText,
} from './common';
import { parsePercentToBps } from '@/lib/financial/gst';

export const VENDOR_CATEGORIES = [
  'Carpenter',
  'Electrician',
  'Plumber',
  'Painter',
  'Civil contractor',
  'Material supplier',
  'Labour contractor',
  'Other',
] as const;
export type VendorCategory = (typeof VENDOR_CATEGORIES)[number];

export const PROJECT_STATUSES = ['active', 'on_hold', 'completed', 'cancelled'] as const;
export type ProjectStatus = (typeof PROJECT_STATUSES)[number];
export const PROJECT_STATUS_LABEL: Record<ProjectStatus, string> = {
  active: 'Active',
  on_hold: 'On hold',
  completed: 'Completed',
  cancelled: 'Cancelled',
};

/** Client form. `requireContact` comes from workspace settings (default: required). */
export function clientSchema(opts: { requireContact: boolean }) {
  return z.object({
    name: requiredText('Client name'),
    mapsUrl: optionalMapsUrl,
    manualLocation: optionalText('Location', 500),
    contactNumber: phoneNumber({ required: opts.requireContact }),
    requestId: id.optional(),
  });
}
export type ClientFormInput = z.input<ReturnType<typeof clientSchema>>;
export type ClientFormValues = z.output<ReturnType<typeof clientSchema>>;

export const projectSchema = z
  .object({
    clientId: requiredId('a client'),
    name: requiredText('Project name'),
    projectTypeId: requiredId('a project type'),
    status: z.enum(PROJECT_STATUSES),
    proposal: amountAllowZero('Proposal value'),
    finalised: amountAllowZero('Finalised value'),
    ...gstFields,
    requestId: id.optional(),
  })
  .superRefine(refineGst)
  .transform(normaliseGst);
export type ProjectFormInput = z.input<typeof projectSchema>;
export type ProjectFormValues = z.output<typeof projectSchema>;

export const additionalWorkSchema = z
  .object({
    description: requiredText('Work description', 500),
    amount: amountPositive('Base amount'),
    ...gstFields,
    requestId: id.optional(),
  })
  .superRefine(refineGst)
  .transform(normaliseGst);
export type AdditionalWorkFormInput = z.input<typeof additionalWorkSchema>;
export type AdditionalWorkFormValues = z.output<typeof additionalWorkSchema>;

export const incomeSchema = z.object({
  clientId: requiredId('a client'),
  projectId: requiredId('a project'),
  paidOn: isoDate('Payment date'),
  amount: amountPositive('Amount'),
  note: optionalText('Note', 1000),
  requestId: id.optional(),
});
export type IncomeFormInput = z.input<typeof incomeSchema>;
export type IncomeFormValues = z.output<typeof incomeSchema>;

export const expenseSchema = z
  .object({
    payeeMode: z.enum(['vendor', 'manual']),
    vendorId: z.string(),
    payeeName: z.string().trim().max(160, 'Payee name must be 160 characters or fewer'),
    projectId: requiredId('a project'),
    paidOn: isoDate('Payment date'),
    amount: amountPositive('Amount'),
    purpose: requiredText('Purpose', 300),
    note: optionalText('Note', 1000),
    requestId: id.optional(),
  })
  .superRefine((v, ctx) => {
    if (v.payeeMode === 'vendor' && !id.safeParse(v.vendorId).success) {
      ctx.addIssue({ code: 'custom', path: ['vendorId'], message: 'Select a vendor or contractor' });
    }
    if (v.payeeMode === 'manual' && v.payeeName.length === 0) {
      ctx.addIssue({ code: 'custom', path: ['payeeName'], message: 'Enter who was paid' });
    }
  })
  .transform((v) => ({
    ...v,
    vendorId: v.payeeMode === 'vendor' ? v.vendorId : null,
    payeeName: v.payeeMode === 'manual' ? v.payeeName : null,
  }));
export type ExpenseFormInput = z.input<typeof expenseSchema>;
export type ExpenseFormValues = z.output<typeof expenseSchema>;

export const voidSchema = z.object({ id, reason: optionalText('Reason', 500) });

export function vendorSchema() {
  return z.object({
    name: requiredText('Name'),
    contactNumber: phoneNumber({ required: false }),
    category: z.enum(VENDOR_CATEGORIES),
    address: optionalText('Address', 500),
  });
}
export type VendorFormInput = z.input<ReturnType<typeof vendorSchema>>;
export type VendorFormValues = z.output<ReturnType<typeof vendorSchema>>;

export const projectTypeSchema = z.object({ name: requiredText('Project type name', 80) });
export type ProjectTypeFormInput = z.input<typeof projectTypeSchema>;

export const gstRateSchema = z.object({
  percent: z
    .string()
    .trim()
    .min(1, 'Enter a GST percentage')
    .transform((v, ctx) => {
      const bps = parsePercentToBps(v);
      if (bps === null) {
        ctx.addIssue({ code: 'custom', message: 'Enter a percentage above 0 and up to 100 (max 2 decimals)' });
        return z.NEVER;
      }
      return bps;
    }),
});
export type GstRateFormInput = z.input<typeof gstRateSchema>;

export const workspaceSettingsSchema = z.object({
  gstOnFinalisedEnabled: z.boolean(),
  gstOnAdditionalWorkEnabled: z.boolean(),
  requireClientContact: z.boolean(),
});

export const themeSchema = z.object({ theme: z.enum(['dark', 'light', 'system']) });

export const loginSchema = z.object({
  email: z.string().trim().min(1, 'Enter your email').pipe(z.email('Enter a valid email address')),
  password: z.string().min(1, 'Enter your password'),
});
export type LoginInput = z.input<typeof loginSchema>;

export const emailLinkSchema = z.object({
  email: z.string().trim().min(1, 'Enter your email').pipe(z.email('Enter a valid email address')),
});
export type EmailLinkInput = z.input<typeof emailLinkSchema>;

export const signInCodeSchema = z.object({
  email: z.string().trim().min(1, 'Enter your email').pipe(z.email('Enter a valid email address')),
  code: z.string().trim().regex(/^\d{6,10}$/, 'Enter the numeric code from your email'),
});
export type SignInCodeInput = z.input<typeof signInCodeSchema>;

export type ActionResult<T = undefined> =
  | { ok: true; data?: T; message?: string }
  | { ok: false; error: string; fieldErrors?: Record<string, string> };
