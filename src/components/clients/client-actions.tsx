'use client';
import * as React from 'react';
import { useRouter } from 'next/navigation';
import { Archive, ArchiveRestore, MoreHorizontal, Pencil, Trash2 } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from '@/components/ui/dropdown-menu';
import { ConfirmDialog } from '@/components/shared/confirm-dialog';
import { FormDialog } from '@/components/shared/form-dialog';
import { archiveClientAction, deleteClientAction } from '@/features/clients/actions';
import type { ClientRow } from '@/types/db';
import { ClientForm } from './client-form';

export function ClientActions({ client, requireContact, projectCount }: { client: ClientRow; requireContact: boolean; projectCount: number }) {
  const router = useRouter();
  const [editOpen, setEditOpen] = React.useState(false);
  const [delOpen, setDelOpen] = React.useState(false);
  const [archiveOpen, setArchiveOpen] = React.useState(false);
  const archived = Boolean(client.archived_at);
  return (
    <>
      <Button variant="secondary" size="sm" onClick={() => setEditOpen(true)} data-testid="edit-client">
        <Pencil /> Edit
      </Button>
      <DropdownMenu>
        <DropdownMenuTrigger asChild>
          <Button variant="outline" size="icon-sm" aria-label="More client actions" data-testid="client-more">
            <MoreHorizontal />
          </Button>
        </DropdownMenuTrigger>
        <DropdownMenuContent>
          <DropdownMenuItem onSelect={() => setArchiveOpen(true)}>
            {archived ? <ArchiveRestore /> : <Archive />}
            {archived ? 'Restore client' : 'Archive client'}
          </DropdownMenuItem>
          <DropdownMenuItem onSelect={() => setDelOpen(true)} className="text-danger [&_svg]:text-danger" data-testid="delete-client">
            <Trash2 /> Delete client
          </DropdownMenuItem>
        </DropdownMenuContent>
      </DropdownMenu>

      <FormDialog open={editOpen} onOpenChange={setEditOpen} title="Edit client" description="Changes affect only this client's details — projects and payments are untouched.">
        {(close) => <ClientForm requireContact={requireContact} client={client} inDialog onDone={() => { close(); router.refresh(); }} />}
      </FormDialog>

      <ConfirmDialog
        open={archiveOpen}
        onOpenChange={setArchiveOpen}
        title={archived ? 'Restore this client?' : 'Archive this client?'}
        description={archived ? 'The client will appear in lists and forms again.' : 'The client is hidden from lists and new-entry forms. Projects and all financial history are kept.'}
        confirmLabel={archived ? 'Restore' : 'Archive'}
        onConfirm={() => archiveClientAction(client.id, !archived)}
      />
      <ConfirmDialog
        open={delOpen}
        onOpenChange={setDelOpen}
        title="Delete this client?"
        description={
          projectCount > 0
            ? `${client.name} has ${projectCount} project${projectCount === 1 ? '' : 's'}, so it cannot be deleted. Archive the client instead to keep the history.`
            : `${client.name} will be permanently deleted. This cannot be undone.`
        }
        confirmLabel="Delete client"
        onConfirm={() => deleteClientAction(client.id)}
        onDone={() => router.push('/dashboard?view=clients')}
      />
    </>
  );
}
