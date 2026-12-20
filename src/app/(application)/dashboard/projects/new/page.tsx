import type { Metadata } from 'next';
import Link from 'next/link';
import { Users } from 'lucide-react';
import { ProjectForm } from '@/components/projects/project-form';
import { Button } from '@/components/ui/button';
import { EmptyState } from '@/components/shared/empty-state';
import { PageHeader } from '@/components/shared/page-header';
import { requireContext } from '@/lib/auth/context';
import { listClientOptions } from '@/services/clients';
import { listGstRates, listProjectTypes } from '@/services/settings';

export const metadata: Metadata = { title: 'New project' };

export default async function NewProjectPage({ searchParams }: { searchParams: Promise<{ clientId?: string }> }) {
  const ctx = await requireContext();
  const { clientId } = await searchParams;
  const [clients, types, rates] = await Promise.all([listClientOptions(ctx.db), listProjectTypes(ctx.db), listGstRates(ctx.db)]);
  const crumbs = [{ label: 'Dashboard', href: '/dashboard' }, { label: 'Projects', href: '/dashboard?view=projects' }, { label: 'New project' }];
  return (
    <div className="mx-auto max-w-2xl">
      <PageHeader title="New project" subtitle="Every project belongs to a client." back={{ href: '/dashboard?view=projects', label: 'Projects' }} crumbs={crumbs} />
      {clients.length === 0 ? (
        <EmptyState
          icon={<Users />}
          title="Add a client first"
          description="A project needs a client. Create one, then come back here."
          action={
            <Button asChild>
              <Link href="/dashboard/clients/new">Add client</Link>
            </Button>
          }
        />
      ) : types.length === 0 ? (
        <EmptyState
          title="Add a project type first"
          description="Project types are managed in Settings."
          action={
            <Button asChild>
              <Link href="/settings?tab=project-types">Open Settings</Link>
            </Button>
          }
        />
      ) : (
        <div className="surface-card p-5 md:p-7">
          <ProjectForm
            clients={clients}
            projectTypes={types}
            gstRates={rates}
            gstAllowed={ctx.settings.gst_on_finalised_enabled}
            defaultClientId={clients.some((c) => c.id === clientId) ? clientId : undefined}
          />
        </div>
      )}
    </div>
  );
}
