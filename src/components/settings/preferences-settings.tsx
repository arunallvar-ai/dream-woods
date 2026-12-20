'use client';
import * as React from 'react';
import { useRouter } from 'next/navigation';
import { toast } from 'sonner';
import { Switch } from '@/components/ui/switch';
import { updateWorkspaceSettingsAction } from '@/features/settings/actions';
import type { WorkspaceSettingsRow } from '@/types/db';

export function PreferencesSettings({ settings, workspaceName }: { settings: WorkspaceSettingsRow; workspaceName: string }) {
  const router = useRouter();
  const [busy, setBusy] = React.useState(false);
  async function setRequire(v: boolean) {
    setBusy(true);
    try {
      const r = await updateWorkspaceSettingsAction({
        gstOnFinalisedEnabled: settings.gst_on_finalised_enabled,
        gstOnAdditionalWorkEnabled: settings.gst_on_additional_work_enabled,
        requireClientContact: v,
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
    <section aria-labelledby="pref-h" className="flex flex-col gap-4">
      <div>
        <h2 id="pref-h" className="text-lg font-extrabold">
          Application preferences
        </h2>
        <p className="text-sm text-muted-foreground">Rules that apply to everyone in {workspaceName}.</p>
      </div>
      <div className="surface-card divide-y divide-border overflow-hidden">
        <div className="flex items-center justify-between gap-4 px-4 py-4">
          <div>
            <label htmlFor="require-contact" className="text-[15px] font-bold">
              Require a contact number for new clients
            </label>
            <p className="mt-0.5 text-[13px] text-muted-foreground">When off, a client can be saved without a phone number.</p>
          </div>
          <Switch id="require-contact" checked={settings.require_client_contact} disabled={busy} onCheckedChange={setRequire} />
        </div>
        <div className="flex items-center justify-between gap-4 px-4 py-4">
          <div>
            <p className="text-[15px] font-bold">Currency</p>
            <p className="mt-0.5 text-[13px] text-muted-foreground">All amounts are in Indian Rupees (₹) with Indian digit grouping, stored exactly in paise.</p>
          </div>
          <span className="rounded-full bg-surface px-3 py-1 text-sm font-extrabold">₹ INR</span>
        </div>
      </div>
    </section>
  );
}
