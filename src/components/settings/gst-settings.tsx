'use client';
import * as React from 'react';
import { useRouter } from 'next/navigation';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { toast } from 'sonner';
import { Plus, Star, Trash2 } from 'lucide-react';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Switch } from '@/components/ui/switch';
import { ConfirmDialog } from '@/components/shared/confirm-dialog';
import { FormField } from '@/components/shared/form-field';
import { FormError } from '@/components/shared/form-parts';
import { useActionForm } from '@/hooks/use-action-form';
import { createGstRateAction, deleteGstRateAction, setDefaultGstRateAction, setGstRateActiveAction, updateWorkspaceSettingsAction } from '@/features/settings/actions';
import { formatRateBps } from '@/lib/financial/gst';
import { gstRateSchema, type GstRateFormInput } from '@/lib/validations/schemas';
import type { GstRateRow, WorkspaceSettingsRow } from '@/types/db';

function ToggleRow({ id, title, description, checked, onChange, busy }: { id: string; title: string; description: string; checked: boolean; onChange: (v: boolean) => void; busy: boolean }) {
  return (
    <div className="flex items-center justify-between gap-4 px-4 py-4">
      <div>
        <label htmlFor={id} className="text-[15px] font-bold">
          {title}
        </label>
        <p className="mt-0.5 text-[13px] text-muted-foreground">{description}</p>
      </div>
      <Switch id={id} checked={checked} disabled={busy} onCheckedChange={onChange} />
    </div>
  );
}

function RateRow({ rate }: { rate: GstRateRow }) {
  const router = useRouter();
  const [delOpen, setDelOpen] = React.useState(false);
  const run = async (fn: () => Promise<{ ok: boolean; message?: string; error?: string }>) => {
    const r = await fn();
    if (r.ok) {
      toast.success(r.message ?? 'Saved');
      router.refresh();
    } else toast.error(r.error ?? 'Failed');
  };
  return (
    <li data-testid="gst-rate-row" className="flex flex-wrap items-center gap-x-3 gap-y-2 px-4 py-3">
      <span className="amount w-16 text-lg font-extrabold">{formatRateBps(rate.rate_bps)}</span>
      {rate.is_default && <Badge tone="primary">Default</Badge>}
      {!rate.is_active && <Badge>Disabled</Badge>}
      <span className="flex-1" />
      {!rate.is_default && rate.is_active && (
        <Button variant="ghost" size="sm" onClick={() => run(() => setDefaultGstRateAction(rate.id))}>
          <Star /> Make default
        </Button>
      )}
      <label className="flex items-center gap-2 text-[13px] font-semibold text-muted-foreground">
        <span>{rate.is_active ? 'Selectable' : 'Hidden'}</span>
        <Switch aria-label={`${formatRateBps(rate.rate_bps)} selectable`} checked={rate.is_active} onCheckedChange={(v) => run(() => setGstRateActiveAction(rate.id, v))} />
      </label>
      <Button variant="ghost" size="icon-sm" aria-label={`Remove ${formatRateBps(rate.rate_bps)}`} className="text-danger hover:text-danger" onClick={() => setDelOpen(true)}>
        <Trash2 />
      </Button>
      <ConfirmDialog
        open={delOpen}
        onOpenChange={setDelOpen}
        title={`Remove ${formatRateBps(rate.rate_bps)}?`}
        description="It will no longer be offered. Projects and additional work that already used this rate keep it — their GST never changes."
        confirmLabel="Remove"
        onConfirm={() => deleteGstRateAction(rate.id)}
      />
    </li>
  );
}

export function GstSettings({ rates, settings }: { rates: GstRateRow[]; settings: WorkspaceSettingsRow }) {
  const router = useRouter();
  const [busy, setBusy] = React.useState(false);
  const form = useForm<GstRateFormInput, unknown, { percent: number }>({ resolver: zodResolver(gstRateSchema), defaultValues: { percent: '' }, mode: 'onTouched' });
  const { errors, isSubmitting } = form.formState;
  const { submit, formError } = useActionForm<GstRateFormInput>(form, (v) => createGstRateAction(v), {
    onSuccess: () => {
      form.reset({ percent: '' });
      router.refresh();
    },
  });

  async function save(patch: Partial<{ gstOnFinalisedEnabled: boolean; gstOnAdditionalWorkEnabled: boolean }>) {
    setBusy(true);
    try {
      const r = await updateWorkspaceSettingsAction({
        gstOnFinalisedEnabled: settings.gst_on_finalised_enabled,
        gstOnAdditionalWorkEnabled: settings.gst_on_additional_work_enabled,
        requireClientContact: settings.require_client_contact,
        ...patch,
      });
      if (r.ok) {
        toast.success(r.message ?? 'Saved');
        router.refresh();
      } else toast.error(r.error);
    } finally {
      setBusy(false);
    }
  }

  return (
    <section aria-labelledby="gst-h" className="flex flex-col gap-5">
      <div>
        <h2 id="gst-h" className="text-lg font-extrabold">
          GST configuration
        </h2>
        <p className="text-sm text-muted-foreground">GST is never forced. Each project value and each additional-work item chooses its own setting.</p>
      </div>
      <div className="surface-card divide-y divide-border overflow-hidden">
        <ToggleRow id="gst-finalised" title="Allow GST on finalised project value" description="Shows the optional GST switch on the project's finalised value." checked={settings.gst_on_finalised_enabled} onChange={(v) => save({ gstOnFinalisedEnabled: v })} busy={busy} />
        <ToggleRow id="gst-additional" title="Allow GST on additional work" description="Each additional-work item then has its own independent GST switch and rate." checked={settings.gst_on_additional_work_enabled} onChange={(v) => save({ gstOnAdditionalWorkEnabled: v })} busy={busy} />
      </div>

      <div>
        <h3 className="mb-2 text-sm font-extrabold">Available GST percentages</h3>
        <ul role="list" className="surface-card divide-y divide-border overflow-hidden">
          {rates.map((r) => (
            <RateRow key={r.id} rate={r} />
          ))}
          {rates.length === 0 && <li className="px-4 py-6 text-center text-sm text-muted-foreground">No percentages configured.</li>}
        </ul>
      </div>

      <form onSubmit={submit} noValidate aria-label="Add GST percentage" className="surface-card flex flex-col gap-3 p-4">
        <FormError message={formError} />
        <FormField name="percent" label="Add a GST percentage" error={errors.percent?.message} hint="e.g. 18 or 2.5. Changing the list never alters existing records.">
          {(p) => (
            <div className="flex gap-2">
              <Input inputMode="decimal" autoComplete="off" placeholder="18" {...p} {...form.register('percent')} />
              <Button type="submit" loading={isSubmitting} data-testid="add-gst-rate">
                <Plus /> Add
              </Button>
            </div>
          )}
        </FormField>
      </form>
    </section>
  );
}
