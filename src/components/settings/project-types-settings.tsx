'use client';
import * as React from 'react';
import { useRouter } from 'next/navigation';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { toast } from 'sonner';
import { ArchiveRestore, Pencil, Plus, Trash2 } from 'lucide-react';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { DialogBody } from '@/components/ui/dialog';
import { Input } from '@/components/ui/input';
import { ConfirmDialog } from '@/components/shared/confirm-dialog';
import { EmptyState } from '@/components/shared/empty-state';
import { FormDialog } from '@/components/shared/form-dialog';
import { FormField } from '@/components/shared/form-field';
import { FormActions, FormError } from '@/components/shared/form-parts';
import { useActionForm } from '@/hooks/use-action-form';
import { createProjectTypeAction, deleteProjectTypeAction, renameProjectTypeAction, restoreProjectTypeAction } from '@/features/settings/actions';
import { projectTypeSchema, type ProjectTypeFormInput } from '@/lib/validations/schemas';
import type { ProjectTypeRow } from '@/types/db';

function TypeForm({ type, onDone }: { type?: ProjectTypeRow; onDone: () => void }) {
  const form = useForm<ProjectTypeFormInput>({ resolver: zodResolver(projectTypeSchema), defaultValues: { name: type?.name ?? '' }, mode: 'onTouched' });
  const { errors, isSubmitting } = form.formState;
  const { submit, formError } = useActionForm<ProjectTypeFormInput>(
    form,
    (v) => (type ? renameProjectTypeAction(v, { id: type.id, version: type.row_version }) : createProjectTypeAction(v)),
    { onSuccess: onDone },
  );
  return (
    <form onSubmit={submit} noValidate aria-label={type ? 'Rename project type' : 'Add project type'} className="flex min-h-0 flex-1 flex-col">
      <DialogBody>
        <div className="flex flex-col gap-4">
          <FormError message={formError} />
          <FormField name="name" label="Project type name" required error={errors.name?.message}>
            {(p) => <Input autoComplete="off" placeholder="e.g. Hospitality" {...p} {...form.register('name')} />}
          </FormField>
        </div>
      </DialogBody>
      <FormActions submitLabel={type ? 'Save' : 'Add type'} busy={isSubmitting} inDialog />
    </form>
  );
}

function Row({ type }: { type: ProjectTypeRow }) {
  const router = useRouter();
  const [editOpen, setEditOpen] = React.useState(false);
  const [delOpen, setDelOpen] = React.useState(false);
  const archived = Boolean(type.archived_at);
  return (
    <li data-testid="project-type-row" className="flex items-center gap-3 px-4 py-3">
      <span className="min-w-0 flex-1 truncate text-[15px] font-bold">{type.name}</span>
      {archived && <Badge>Archived</Badge>}
      {archived ? (
        <Button
          variant="ghost"
          size="sm"
          onClick={async () => {
            const r = await restoreProjectTypeAction(type.id);
            if (r.ok) {
              toast.success(r.message ?? 'Restored');
              router.refresh();
            } else toast.error(r.error);
          }}
        >
          <ArchiveRestore /> Restore
        </Button>
      ) : (
        <>
          <Button variant="ghost" size="icon-sm" aria-label={`Rename ${type.name}`} onClick={() => setEditOpen(true)}>
            <Pencil />
          </Button>
          <Button variant="ghost" size="icon-sm" aria-label={`Delete ${type.name}`} onClick={() => setDelOpen(true)} className="text-danger hover:text-danger">
            <Trash2 />
          </Button>
        </>
      )}
      <FormDialog open={editOpen} onOpenChange={setEditOpen} title="Rename project type">
        {(close) => <TypeForm type={type} onDone={close} />}
      </FormDialog>
      <ConfirmDialog
        open={delOpen}
        onOpenChange={setDelOpen}
        title={`Delete “${type.name}”?`}
        description="If existing projects use this type it is archived instead (hidden from new projects, history untouched). Unused types are removed."
        confirmLabel="Delete"
        onConfirm={() => deleteProjectTypeAction(type.id)}
      />
    </li>
  );
}

export function ProjectTypesSettings({ types }: { types: ProjectTypeRow[] }) {
  const [q, setQ] = React.useState('');
  const shown = types.filter((t) => t.name.toLowerCase().includes(q.trim().toLowerCase()));
  return (
    <section aria-labelledby="pt-h" className="flex flex-col gap-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 id="pt-h" className="text-lg font-extrabold">
            Project types
          </h2>
          <p className="text-sm text-muted-foreground">Used when creating projects, e.g. Residential, Villa, Office.</p>
        </div>
        <FormDialog
          title="Add project type"
          trigger={
            <Button size="sm" data-testid="add-project-type">
              <Plus /> Add type
            </Button>
          }
        >
          {(close) => <TypeForm onDone={close} />}
        </FormDialog>
      </div>
      <Input type="search" aria-label="Search project types" placeholder="Search project types" value={q} onChange={(e) => setQ(e.target.value)} />
      {shown.length === 0 ? (
        <EmptyState title={types.length === 0 ? 'No project types yet' : 'No matching project types'} description={types.length === 0 ? 'Add the kinds of projects you take on.' : undefined} />
      ) : (
        <ul role="list" className="surface-card divide-y divide-border overflow-hidden">
          {shown.map((t) => (
            <Row key={t.id} type={t} />
          ))}
        </ul>
      )}
    </section>
  );
}
