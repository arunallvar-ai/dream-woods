'use client';
import * as React from 'react';
import { MoreVertical, Pencil, Plus, Trash2 } from 'lucide-react';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from '@/components/ui/dropdown-menu';
import { ConfirmDialog } from '@/components/shared/confirm-dialog';
import { EmptyState } from '@/components/shared/empty-state';
import { FormDialog } from '@/components/shared/form-dialog';
import { Money } from '@/components/shared/money';
import { deleteAdditionalWorkAction } from '@/features/projects/actions';
import { formatRateBps } from '@/lib/financial/gst';
import type { AdditionalWorkRow, GstRateRow } from '@/types/db';
import { AdditionalWorkForm } from './additional-work-form';

function Entry({ entry, projectId, gstRates, gstAllowed }: { entry: AdditionalWorkRow; projectId: string; gstRates: GstRateRow[]; gstAllowed: boolean }) {
  const [editOpen, setEditOpen] = React.useState(false);
  const [delOpen, setDelOpen] = React.useState(false);
  return (
    <li data-testid="additional-work-row" className="flex items-start gap-3 px-4 py-4 md:px-5">
      <div className="min-w-0 flex-1">
        <p className="text-[15px] font-bold">{entry.description}</p>
        <p className="mt-1 flex flex-wrap items-center gap-x-2 gap-y-1 text-[13px] text-muted-foreground">
          <span>
            Base <Money paise={entry.base_paise} className="font-semibold text-foreground" />
          </span>
          {entry.gst_enabled ? (
            <Badge tone="primary">
              GST {formatRateBps(entry.gst_rate_bps)} · <Money paise={entry.gst_paise} />
            </Badge>
          ) : (
            <Badge>No GST</Badge>
          )}
        </p>
      </div>
      <p className="shrink-0 text-right">
        <span className="block text-[11px] font-semibold uppercase tracking-wide text-muted-foreground">Total</span>
        <Money paise={entry.total_paise} className="text-base font-extrabold" data-testid="aw-total" />
      </p>
      <DropdownMenu>
        <DropdownMenuTrigger asChild>
          <Button variant="ghost" size="icon-sm" aria-label={`Actions for ${entry.description}`} data-testid="aw-actions">
            <MoreVertical />
          </Button>
        </DropdownMenuTrigger>
        <DropdownMenuContent>
          <DropdownMenuItem onSelect={() => setEditOpen(true)} data-testid="aw-edit">
            <Pencil /> Edit
          </DropdownMenuItem>
          <DropdownMenuItem onSelect={() => setDelOpen(true)} className="text-danger [&_svg]:text-danger" data-testid="aw-delete">
            <Trash2 /> Delete
          </DropdownMenuItem>
        </DropdownMenuContent>
      </DropdownMenu>
      <FormDialog open={editOpen} onOpenChange={setEditOpen} title="Edit additional work">
        {(close) => <AdditionalWorkForm projectId={projectId} gstRates={gstRates} gstAllowed={gstAllowed} entry={entry} onDone={close} />}
      </FormDialog>
      <ConfirmDialog
        open={delOpen}
        onOpenChange={setDelOpen}
        title="Delete this additional work?"
        description={
          <>
            “{entry.description}” (<Money paise={entry.total_paise} className="font-bold text-foreground" /> incl. GST) will be removed and the project value will drop by that amount. A record is kept in the audit log.
          </>
        }
        confirmLabel="Delete"
        onConfirm={() => deleteAdditionalWorkAction(entry.id)}
      />
    </li>
  );
}

export function AdditionalWorkList({ projectId, entries, gstRates, gstAllowed }: { projectId: string; entries: AdditionalWorkRow[]; gstRates: GstRateRow[]; gstAllowed: boolean }) {
  return (
    <div className="flex flex-col gap-3">
      <div className="flex items-center justify-between gap-3">
        <h2 className="text-lg font-extrabold">Additional work</h2>
        <FormDialog
          title="Add additional work"
          description="Extra work agreed after the project value was finalised."
          trigger={
            <Button size="sm" data-testid="add-additional-work">
              <Plus /> Add work
            </Button>
          }
        >
          {(close) => <AdditionalWorkForm projectId={projectId} gstRates={gstRates} gstAllowed={gstAllowed} onDone={close} />}
        </FormDialog>
      </div>
      {entries.length === 0 ? (
        <EmptyState title="No additional work yet" description="Add extra items — each can carry its own GST — and the project value updates automatically." />
      ) : (
        <ul role="list" className="surface-card divide-y divide-border overflow-hidden">
          {entries.map((e) => (
            <Entry key={e.id} entry={e} projectId={projectId} gstRates={gstRates} gstAllowed={gstAllowed} />
          ))}
        </ul>
      )}
    </div>
  );
}
