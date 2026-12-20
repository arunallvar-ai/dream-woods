'use client';
import * as React from 'react';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { Select, Textarea } from '@/components/ui/input';
import { Input } from '@/components/ui/input';
import { DialogBody } from '@/components/ui/dialog';
import { FormField } from '@/components/shared/form-field';
import { AmountEcho, CurrencyInput } from '@/components/shared/currency-input';
import { FormActions, FormError } from '@/components/shared/form-parts';
import { useActionForm } from '@/hooks/use-action-form';
import { createIncomeAction, updateIncomeAction } from '@/features/income/actions';
import { paiseToInputString } from '@/lib/financial/money';
import { todayISO } from '@/lib/formatters/date';
import { incomeSchema, type IncomeFormInput, type IncomeFormValues } from '@/lib/validations/schemas';
import type { TransactionRow } from '@/types/db';

export interface ClientOption {
  id: string;
  name: string;
}
export interface ProjectOptionItem {
  project_id: string;
  project_name: string;
  client_id: string;
  client_name: string;
}

export function IncomeForm({
  clients,
  projects,
  defaults,
  entry,
  onDone,
}: {
  clients: ClientOption[];
  projects: ProjectOptionItem[];
  defaults?: { clientId?: string; projectId?: string };
  entry?: TransactionRow;
  onDone: () => void;
}) {
  const [requestId] = React.useState(() => crypto.randomUUID());
  const form = useForm<IncomeFormInput, unknown, IncomeFormValues>({
    resolver: zodResolver(incomeSchema),
    mode: 'onTouched',
    defaultValues: {
      clientId: entry?.client_id ?? defaults?.clientId ?? '',
      projectId: entry?.project_id ?? defaults?.projectId ?? '',
      paidOn: entry?.paid_on ?? todayISO(),
      amount: entry ? paiseToInputString(entry.amount_paise) : '',
      note: entry?.note ?? '',
      requestId,
    },
  });
  const { errors, isSubmitting } = form.formState;
  const [clientId, amount] = form.watch(['clientId', 'amount']);
  const clientProjects = projects.filter((p) => p.client_id === clientId);

  const { submit, formError } = useActionForm<IncomeFormInput, { id: string }>(
    form,
    (values) => (entry ? updateIncomeAction(values, { id: entry.id, version: entry.row_version }) : createIncomeAction({ ...values, requestId })),
    { onSuccess: () => onDone() },
  );

  const clientReg = form.register('clientId');
  return (
    <form onSubmit={submit} noValidate aria-label={entry ? 'Edit payment received' : 'Record payment received'} className="flex min-h-0 flex-1 flex-col">
      <DialogBody>
        <div className="flex flex-col gap-4">
          <FormError message={formError} />
          <FormField name="clientId" label="Client" required error={errors.clientId?.message}>
            {(p) => (
              <Select
                {...p}
                {...clientReg}
                disabled={Boolean(entry)}
                onChange={(e) => {
                  void clientReg.onChange(e);
                  const options = projects.filter((x) => x.client_id === e.target.value);
                  form.setValue('projectId', options.length === 1 ? options[0]!.project_id : '', { shouldValidate: false });
                }}
              >
                <option value="">Select a client…</option>
                {clients.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.name}
                  </option>
                ))}
              </Select>
            )}
          </FormField>
          <FormField name="projectId" label="Project" required error={errors.projectId?.message} hint={clientId && clientProjects.length === 0 ? 'This client has no projects yet — create one first.' : undefined}>
            {(p) => (
              <Select {...p} disabled={!clientId || clientProjects.length === 0} {...form.register('projectId')}>
                <option value="">{clientId ? 'Select a project…' : 'Select a client first'}</option>
                {clientProjects.map((x) => (
                  <option key={x.project_id} value={x.project_id}>
                    {x.project_name}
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
          <FormField name="note" label="Comment / note" error={errors.note?.message} hint="e.g. Advance, second-stage payment, final settlement">
            {(p) => <Textarea rows={2} {...p} {...form.register('note')} />}
          </FormField>
        </div>
      </DialogBody>
      <FormActions submitLabel={entry ? 'Save changes' : 'Record income'} busy={isSubmitting} inDialog />
    </form>
  );
}
