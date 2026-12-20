'use client';
import * as React from 'react';
import { useRouter } from 'next/navigation';
import { MoreHorizontal, Pencil, Trash2 } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from '@/components/ui/dropdown-menu';
import { ConfirmDialog } from '@/components/shared/confirm-dialog';
import { FormDialog } from '@/components/shared/form-dialog';
import { deleteProjectAction } from '@/features/projects/actions';
import type { GstRateRow, ProjectRow, ProjectTypeRow } from '@/types/db';
import { ProjectForm } from './project-form';

export function ProjectActions({
  project,
  clients,
  projectTypes,
  gstRates,
  gstAllowed,
  hasHistory,
}: {
  project: ProjectRow;
  clients: { id: string; name: string }[];
  projectTypes: ProjectTypeRow[];
  gstRates: GstRateRow[];
  gstAllowed: boolean;
  hasHistory: boolean;
}) {
  const router = useRouter();
  const [editOpen, setEditOpen] = React.useState(false);
  const [delOpen, setDelOpen] = React.useState(false);
  return (
    <>
      <Button variant="secondary" size="sm" onClick={() => setEditOpen(true)} data-testid="edit-project">
        <Pencil /> Edit
      </Button>
      <DropdownMenu>
        <DropdownMenuTrigger asChild>
          <Button variant="outline" size="icon-sm" aria-label="More project actions">
            <MoreHorizontal />
          </Button>
        </DropdownMenuTrigger>
        <DropdownMenuContent>
          <DropdownMenuItem onSelect={() => setDelOpen(true)} className="text-danger [&_svg]:text-danger">
            <Trash2 /> Delete project
          </DropdownMenuItem>
        </DropdownMenuContent>
      </DropdownMenu>
      <FormDialog open={editOpen} onOpenChange={setEditOpen} title="Edit project" description="Proposal and finalised values are stored separately.">
        {(close) => (
          <ProjectForm
            inDialog
            clients={clients}
            projectTypes={projectTypes}
            gstRates={gstRates}
            gstAllowed={gstAllowed}
            project={project}
            onDone={() => {
              close();
              router.refresh();
            }}
          />
        )}
      </FormDialog>
      <ConfirmDialog
        open={delOpen}
        onOpenChange={setDelOpen}
        title="Delete this project?"
        description={
          hasHistory
            ? 'This project has additional work or recorded payments, so it cannot be deleted — financial history is always preserved. Set its status to Completed or Cancelled instead.'
            : `“${project.name}” has no additional work or payments and will be permanently deleted. This cannot be undone.`
        }
        confirmLabel="Delete project"
        onConfirm={() => deleteProjectAction(project.id)}
        onDone={() => router.push('/dashboard?view=projects')}
      />
    </>
  );
}
