'use client';
import * as React from 'react';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { Input, Select, Textarea } from '@/components/ui/input';
import { DialogBody } from '@/components/ui/dialog';
import { FormField } from '@/components/shared/form-field';
import { AmountEcho, CurrencyInput } from '@/components/shared/currency-input';
import { FormActions, FormError, SegmentedControl } from '@/components/shared/form-parts';
import { useActionForm } from '@/hooks/use-action-form';
import { createExpenseAction, updateExpenseAction } from '@/features/expenses/actions';
import { paiseToInputString } from '@/lib/financial/money';
import { todayISO } from '@/lib/formatters/date';
import { expenseSchema, type ExpenseFormInput, type ExpenseFormValues } from '@/lib/validations/schemas';
import type { TransactionRow } from '@/types/db';
import type { ProjectOptionItem } from './income-form';

export function ExpenseForm({
  vendors,
  projects,
  defaultProjectId,
  entry,
  onDone,
}: {
  vendors: { id: string; name: string; category: string }[];
  projects: ProjectOptionItem[];
  defaultProjectId?: string;
  entry?: TransactionRow;
  onDone: () => void;
}) {
  const [requestId] = React.useState(() => crypto.randomUUID());
  const form = useForm<ExpenseFormInput, unknown, ExpenseFormValues>({
    resolver: zodResolver(expenseSchema),
    mode: 'onTouched',
    defaultValues: {
      payeeMode: entry ? (entry.vendor_id ? 'vendor' : 'manual') : 'vendor',
      vendorId: entry?.vendor_id ?? '',
      payeeName: entry?.payee_name ?? '',
      projectId: entry?.project_id ?? defaultProjectId ?? '',
      paidOn: entry?.paid_on ?? todayISO(),
      amount: entry ? paiseToInputString(entry.amount_paise) : '',
      purpose: entry?.purpose ?? '',
      note: entry?.note ?? '',
      requestId,
    },
  });
  const { errors, isSubmitting } = form.formState;
  const [payeeMode, amount] = form.watch(['payeeMode', 'amount']);

  const { submit, formError } = useActionForm<ExpenseFormInput, { id: string }>(
    form,
    (values) => (entry ? updateExpenseAction(values, { id: entry.id, version: entry.row_version }) : createExpenseAction({ ...values, requestId })),
    { onSuccess: () => onDone() },
  );

  return (
    <form onSubmit={submit} noValidate aria-label={entry ? 'Edit expense' : 'Record expense'} className="flex min-h-0 flex-1 flex-col">
      <DialogBody>
        <div className="flex flex-col gap-4">
          <FormError message={formError} />
          <div className="flex flex-col gap-1.5">
            <span className="text-[13px] font-semibold">Paid to</span>
            <SegmentedControl
              label="Payee type"
              value={(payeeMode ?? 'vendor') as 'vendor' | 'manual'}
              onChange={(v) => {
                form.setValue('payeeMode', v, { shouldDirty: true });
                form.clearErrors(['vendorId', 'payeeName']);
              }}
              options={[
                { value: 'vendor', label: 'Vendor / contractor' },
                { value: 'manual', label: 'Someone else' },
              ]}
            />
          </div>
          {payeeMode === 'manual' ? (
            <FormField name="payeeName" label="Payee name" required error={errors.payeeName?.message} hint="For one-time payments to someone not in your vendor directory.">
              {(p) => <Input autoComplete="off" placeholder="e.g. Local tempo driver" {...p} {...form.register('payeeName')} />}
            </FormField>
          ) : (
            <FormField
              name="vendorId"
              label="Vendor / contractor"
              required
              error={errors.vendorId?.message}
              hint={vendors.length === 0 ? 'No vendors yet. Add them in Settings → Vendors, or choose “Someone else”.' : undefined}
            >
              {(p) => (
                <Select {...p} {...form.register('vendorId')}>
                  <option value="">Select a vendor…</option>
                  {vendors.map((v) => (
                    <option key={v.id} value={v.id}>
                      {v.name} — {v.category}
                    </option>
                  ))}
                </Select>
              )}
            </FormField>
          )}
          <FormField name="projectId" label="Project" required error={errors.projectId?.message}>
            {(p) => (
              <Select {...p} {...form.register('projectId')}>
                <option value="">Select a project…</option>
                {projects.map((x) => (
                  <option key={x.project_id} value={x.project_id}>
                    {x.project_name} · {x.client_name}
                  </option>
                ))}
              </Select>
            )}
          </FormField>
          <div className="grid gap-4 sm:grid-cols-2">
            <FormField name="paidOn" label="Payment date" required error={errors.paidOn?.message}>
              {(p) => <Input type="date" min="2000-01-01" max="2100-12-31" {...p} {...form.register('paidOn')} />}
            </FormField>
            <div>
              <FormField name="amount" label="Amount" required error={errors.amount?.message}>
                {(p) => <CurrencyInput {...p} {...form.register('amount')} />}
              </FormField>
              <AmountEcho value={amount} />
            </div>
          </div>
          <FormField name="purpose" label="Purpose" required error={errors.purpose?.message} hint="e.g. Carpenter advance, material purchase, transportation">
            {(p) => <Input autoComplete="off" {...p} {...form.register('purpose')} />}
          </FormField>
          <FormField name="note" label="Additional note" error={errors.note?.message}>
            {(p) => <Textarea rows={2} {...p} {...form.register('note')} />}
          </FormField>
        </div>
      </DialogBody>
      <FormActions submitLabel={entry ? 'Save changes' : 'Record expense'} busy={isSubmitting} inDialog />
    </form>
  );
}
