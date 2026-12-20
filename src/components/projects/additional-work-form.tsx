'use client';
import * as React from 'react';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { Input } from '@/components/ui/input';
import { DialogBody } from '@/components/ui/dialog';
import { FormField } from '@/components/shared/form-field';
import { AmountEcho, CurrencyInput } from '@/components/shared/currency-input';
import { FormActions, FormError } from '@/components/shared/form-parts';
import { GstControl } from '@/components/finance/gst-control';
import { useActionForm } from '@/hooks/use-action-form';
import { createAdditionalWorkAction, updateAdditionalWorkAction } from '@/features/projects/actions';
import { paiseToInputString } from '@/lib/financial/money';
import { additionalWorkSchema, type AdditionalWorkFormInput, type AdditionalWorkFormValues } from '@/lib/validations/schemas';
import type { AdditionalWorkRow, GstRateRow } from '@/types/db';

export function AdditionalWorkForm({
  projectId,
  gstRates,
  gstAllowed,
  entry,
  onDone,
}: {
  projectId: string;
  gstRates: GstRateRow[];
  gstAllowed: boolean;
  entry?: AdditionalWorkRow;
  onDone: () => void;
}) {
  const [requestId] = React.useState(() => crypto.randomUUID());
  const form = useForm<AdditionalWorkFormInput, unknown, AdditionalWorkFormValues>({
    resolver: zodResolver(additionalWorkSchema),
    mode: 'onTouched',
    defaultValues: {
      description: entry?.description ?? '',
      amount: entry ? paiseToInputString(entry.base_paise) : '',
      gstEnabled: entry?.gst_enabled ?? false,
      gstRateBps: entry?.gst_rate_bps ?? 0,
      requestId,
    },
  });
  const { errors, isSubmitting } = form.formState;
  const [amount, gstEnabled, gstRateBps] = form.watch(['amount', 'gstEnabled', 'gstRateBps']);

  const { submit, formError } = useActionForm<AdditionalWorkFormInput, { id: string }>(
    form,
    (values) => (entry ? updateAdditionalWorkAction(values, { id: entry.id, version: entry.row_version }) : createAdditionalWorkAction(projectId, { ...values, requestId })),
    { onSuccess: () => onDone() },
  );

  return (
    <form onSubmit={submit} noValidate aria-label={entry ? 'Edit additional work' : 'Add additional work'} className="flex min-h-0 flex-1 flex-col">
      <DialogBody>
        <div className="flex flex-col gap-4">
          <FormError message={formError} />
          <FormField name="description" label="Work description" required error={errors.description?.message}>
            {(p) => <Input autoComplete="off" placeholder="e.g. Extra wardrobe in guest room" {...p} {...form.register('description')} />}
          </FormField>
          <FormField name="amount" label="Base amount" required error={errors.amount?.message}>
            {(p) => <CurrencyInput {...p} {...form.register('amount')} />}
          </FormField>
          <AmountEcho value={amount} />
          <GstControl
            idPrefix="aw"
            enabled={Boolean(gstEnabled)}
            rateBps={Number(gstRateBps) || 0}
            onChange={(n) => {
              form.setValue('gstEnabled', n.enabled, { shouldDirty: true });
              form.setValue('gstRateBps', n.rateBps, { shouldDirty: true, shouldValidate: form.formState.isSubmitted });
            }}
            rates={gstRates}
            baseText={amount ?? ''}
            allowed={gstAllowed}
            baseLabel="Base amount"
            totalLabel="Total incl. GST"
            error={errors.gstRateBps?.message}
          />
        </div>
      </DialogBody>
      <FormActions submitLabel={entry ? 'Save changes' : 'Add work'} busy={isSubmitting} inDialog />
    </form>
  );
}
