'use client';
import * as React from 'react';
import { Archive, ArchiveRestore, Eye, MoreVertical, Pencil, Phone, Plus, Trash2, MapPin } from 'lucide-react';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Dialog, DialogBody, DialogContent, DialogDescription, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from '@/components/ui/dropdown-menu';
import { ConfirmDialog } from '@/components/shared/confirm-dialog';
import { FormDialog } from '@/components/shared/form-dialog';
import { archiveVendorAction, deleteVendorAction } from '@/features/vendors/actions';
import type { VendorRow } from '@/types/db';
import { VendorForm } from './vendor-form';

export function AddVendorButton() {
  return (
    <FormDialog
      title="Add vendor or contractor"
      trigger={
        <Button size="sm" data-testid="add-vendor">
          <Plus /> Add vendor
        </Button>
      }
    >
      {(close) => <VendorForm onDone={close} />}
    </FormDialog>
  );
}

export function VendorRowItem({ vendor }: { vendor: VendorRow }) {
  const [editOpen, setEditOpen] = React.useState(false);
  const [viewOpen, setViewOpen] = React.useState(false);
  const [delOpen, setDelOpen] = React.useState(false);
  const [archOpen, setArchOpen] = React.useState(false);
  const archived = Boolean(vendor.archived_at);
  return (
    <li data-testid="vendor-row" className="flex items-center gap-3 px-4 py-3.5">
      <button type="button" onClick={() => setViewOpen(true)} className="min-w-0 flex-1 rounded-lg text-left">
        <p className="truncate text-[15px] font-bold">{vendor.name}</p>
        <p className="mt-0.5 flex flex-wrap items-center gap-x-3 text-[13px] text-muted-foreground">
          <Badge tone="primary">{vendor.category}</Badge>
          {vendor.contact_number && <span>{vendor.contact_number}</span>}
        </p>
      </button>
      {archived && <Badge>Archived</Badge>}
      <DropdownMenu>
        <DropdownMenuTrigger asChild>
          <Button variant="ghost" size="icon-sm" aria-label={`Actions for ${vendor.name}`}>
            <MoreVertical />
          </Button>
        </DropdownMenuTrigger>
        <DropdownMenuContent>
          <DropdownMenuItem onSelect={() => setViewOpen(true)}>
            <Eye /> View details
          </DropdownMenuItem>
          <DropdownMenuItem onSelect={() => setEditOpen(true)} data-testid="vendor-edit">
            <Pencil /> Edit
          </DropdownMenuItem>
          <DropdownMenuItem onSelect={() => setArchOpen(true)}>
            {archived ? <ArchiveRestore /> : <Archive />} {archived ? 'Restore' : 'Archive'}
          </DropdownMenuItem>
          <DropdownMenuItem onSelect={() => setDelOpen(true)} className="text-danger [&_svg]:text-danger" data-testid="vendor-delete">
            <Trash2 /> Delete
          </DropdownMenuItem>
        </DropdownMenuContent>
      </DropdownMenu>

      <Dialog open={viewOpen} onOpenChange={setViewOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>{vendor.name}</DialogTitle>
            <DialogDescription>{vendor.category}</DialogDescription>
          </DialogHeader>
          <DialogBody>
            <dl className="flex flex-col gap-4 text-[15px]">
              <div>
                <dt className="text-xs font-bold uppercase tracking-wide text-muted-foreground">Contact</dt>
                <dd className="mt-1 flex items-center gap-2 font-semibold">
                  <Phone aria-hidden className="size-4 text-muted-foreground" />
                  {vendor.contact_number ? <a className="hover:underline" href={`tel:${vendor.contact_number.replace(/[^\d+]/g, '')}`}>{vendor.contact_number}</a> : <span className="font-normal text-muted-foreground">Not provided</span>}
                </dd>
              </div>
              <div>
                <dt className="text-xs font-bold uppercase tracking-wide text-muted-foreground">Address</dt>
                <dd className="mt-1 flex items-start gap-2 font-semibold">
                  <MapPin aria-hidden className="mt-0.5 size-4 shrink-0 text-muted-foreground" />
                  {vendor.address || <span className="font-normal text-muted-foreground">Not provided</span>}
                </dd>
              </div>
            </dl>
          </DialogBody>
        </DialogContent>
      </Dialog>
      <FormDialog open={editOpen} onOpenChange={setEditOpen} title="Edit vendor or contractor">
        {(close) => <VendorForm vendor={vendor} onDone={close} />}
      </FormDialog>
      <ConfirmDialog
        open={archOpen}
        onOpenChange={setArchOpen}
        title={archived ? `Restore ${vendor.name}?` : `Archive ${vendor.name}?`}
        description={archived ? 'The vendor becomes selectable for new expenses again.' : 'Hidden from the expense form. Past expenses keep showing this vendor.'}
        confirmLabel={archived ? 'Restore' : 'Archive'}
        onConfirm={() => archiveVendorAction(vendor.id, !archived)}
      />
      <ConfirmDialog
        open={delOpen}
        onOpenChange={setDelOpen}
        title={`Delete ${vendor.name}?`}
        description="A vendor that has recorded expenses cannot be deleted — archive it instead so history is preserved. Unused vendors are removed permanently."
        confirmLabel="Delete"
        onConfirm={() => deleteVendorAction(vendor.id)}
      />
    </li>
  );
}
