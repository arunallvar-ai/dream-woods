'use client';
import * as React from 'react';
import { useRouter } from 'next/navigation';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { Input, Select } from '@/components/ui/input';
import { DialogBody } from '@/components/ui/dialog';
import { FormField } from '@/components/shared/form-field';
import { AmountEcho, CurrencyInput } from '@/components/shared/currency-input';
import { FormActions, FormError, FormSection } from '@/components/shared/form-parts';
import { GstControl } from '@/components/finance/gst-control';
import { useActionForm } from '@/hooks/use-action-form';
import { createProjectAction, updateProjectAction } from '@/features/projects/actions';
import { paiseToInputString } from '@/lib/financial/money';
import { PROJECT_STATUSES, PROJECT_STATUS_LABEL, projectSchema, type ProjectFormInput, type ProjectFormValues } from '@/lib/validations/schemas';
import type { GstRateRow, ProjectRow, ProjectTypeRow } from '@/types/db';

export function ProjectForm({
  clients,
  projectTypes,
  gstRates,
  gstAllowed,
  defaultClientId,
  project,
  inDialog,
  onDone,
  onCancel,
}: {
  clients: { id: string; name: string }[];
  projectTypes: ProjectTypeRow[];
  gstRates: GstRateRow[];
  gstAllowed: boolean;
  defaultClientId?: string;
  project?: ProjectRow;
  inDialog?: boolean;
  onDone?: (id: string) => void;
  onCancel?: () => void;
}) {
  const router = useRouter();
  const [requestId, setRequestId] = React.useState(() => crypto.randomUUID());
  const form = useForm<ProjectFormInput, unknown, ProjectFormValues>({
    resolver: zodResolver(projectSchema),
    mode: 'onTouched',
    defaultValues: {
      clientId: project?.client_id ?? defaultClientId ?? '',
      name: project?.name ?? '',
      projectTypeId: project?.project_type_id ?? '',
      status: project?.status ?? 'active',
      proposal: project && project.proposal_paise > 0 ? paiseToInputString(project.proposal_paise) : '',
      finalised: project && project.finalised_base_paise > 0 ? paiseToInputString(project.finalised_base_paise) : '',
      gstEnabled: project?.gst_enabled ?? false,
      gstRateBps: project?.gst_rate_bps ?? 0,
      requestId,
    },
  });
  const { errors, isSubmitting } = form.formState;
  const [finalised, gstEnabled, gstRateBps, proposal] = form.watch(['finalised', 'gstEnabled', 'gstRateBps', 'proposal']);

  const { submit, formError } = useActionForm<ProjectFormInput, { id: string }>(
    form,
    (values) => (project ? updateProjectAction(values, { id: project.id, version: project.row_version }) : createProjectAction({ ...values, requestId })),
    {
      onSuccess: (res) => {
        if (!project) setRequestId(crypto.randomUUID());
        const id = res.data?.id ?? project?.id ?? '';
        if (onDone) onDone(id);
        else router.push(`/dashboard/projects/${id}`);
      },
    },
  );

  // A type that was archived after this project was created must still be selectable for that project.
  const typeOptions = projectTypes.filter((t) => !t.archived_at || t.id === project?.project_type_id);
  const Wrapper = inDialog ? DialogBody : 'div';

  return (
    <form onSubmit={submit} noValidate aria-label={project ? 'Edit project' : 'Create project'} className={inDialog ? 'flex min-h-0 flex-1 flex-col' : 'flex flex-col gap-6'}>
      <Wrapper className={inDialog ? undefined : 'flex flex-col gap-6'}>
        <div className="flex flex-col gap-6">
          <FormError message={formError} />
          <FormSection title="Project">
            <FormField name="clientId" label="Client" required error={errors.clientId?.message}>
              {(p) => (
                <Select {...p} disabled={Boolean(project)} {...form.register('clientId')}>
                  <option value="">Select a client…</option>
                  {clients.map((c) => (
                    <option key={c.id} value={c.id}>
                      {c.name}
                    </option>
                  ))}
                </Select>
              )}
            </FormField>
            <FormField name="name" label="Project name" required error={errors.name?.message} hint="Helps tell apart several projects of the same client.">
              {(p) => <Input autoComplete="off" placeholder="e.g. 3BHK full interiors" {...p} {...form.register('name')} />}
            </FormField>
            <div className="grid gap-4 sm:grid-cols-2">
              <FormField name="projectTypeId" label="Project type" required error={errors.projectTypeId?.message}>
                {(p) => (
                  <Select {...p} {...form.register('projectTypeId')}>
                    <option value="">Select a type…</option>
                    {typeOptions.map((t) => (
                      <option key={t.id} value={t.id}>
                        {t.name}
                        {t.archived_at ? ' (archived)' : ''}
                      </option>
                    ))}
                  </Select>
                )}
              </FormField>
              <FormField name="status" label="Status" error={errors.status?.message}>
                {(p) => (
                  <Select {...p} {...form.register('status')}>
                    {PROJECT_STATUSES.map((s) => (
                      <option key={s} value={s}>
                        {PROJECT_STATUS_LABEL[s]}
                      </option>
                    ))}
                  </Select>
                )}
              </FormField>
            </div>
          </FormSection>

          <FormSection title="Proposal value" description="The initial amount quoted to the client. It is kept for reference and is never added to the project total.">
            <FormField name="proposal" label="Proposal amount" error={errors.proposal?.message}>
              {(p) => <CurrencyInput {...p} {...form.register('proposal')} />}
            </FormField>
            <AmountEcho value={proposal} />
          </FormSection>

          <FormSection title="Finalised value" description="The base amount agreed with the client. GST, when applicable, is added on top.">
            <FormField name="finalised" label="Finalised base amount" error={errors.finalised?.message}>
              {(p) => <CurrencyInput {...p} {...form.register('finalised')} />}
            </FormField>
            <GstControl
              idPrefix="finalised"
              enabled={Boolean(gstEnabled)}
              rateBps={Number(gstRateBps) || 0}
              onChange={(n) => {
                form.setValue('gstEnabled', n.enabled, { shouldDirty: true });
                form.setValue('gstRateBps', n.rateBps, { shouldDirty: true, shouldValidate: form.formState.isSubmitted });
              }}
              rates={gstRates}
              baseText={finalised ?? ''}
              allowed={gstAllowed}
              baseLabel="Finalised base value"
              totalLabel="Finalised value incl. GST"
              error={errors.gstRateBps?.message}
            />
          </FormSection>
        </div>
      </Wrapper>
      <FormActions submitLabel={project ? 'Save changes' : 'Create project'} busy={isSubmitting} inDialog={inDialog} onCancel={onCancel ?? (() => router.back())} />
    </form>
  );
}
