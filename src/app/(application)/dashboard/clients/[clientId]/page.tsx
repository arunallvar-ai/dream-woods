import type { Metadata } from 'next';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import { ExternalLink, FolderKanban, MapPin, Phone, Plus } from 'lucide-react';
import { ClientActions } from '@/components/clients/client-actions';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { EmptyState } from '@/components/shared/empty-state';
import { PageHeader } from '@/components/shared/page-header';
import { ProjectCard } from '@/components/projects/project-card';
import { requireContext } from '@/lib/auth/context';
import { getClient } from '@/services/clients';
import { listProjects } from '@/services/projects';

export const metadata: Metadata = { title: 'Client' };

export default async function ClientPage({ params }: { params: Promise<{ clientId: string }> }) {
  const { clientId } = await params;
  const ctx = await requireContext();
  if (!/^[0-9a-f-]{36}$/i.test(clientId)) notFound();
  const client = await getClient(ctx.db, clientId);
  if (!client) notFound();
  const { rows: projects } = await listProjects(ctx.db, { clientId, pageSize: 100 });

  return (
    <div>
      <PageHeader
        title={
          <span className="flex flex-wrap items-center gap-2">
            {client.name}
            {client.archived_at && <Badge>Archived</Badge>}
          </span>
        }
        back={{ href: '/dashboard?view=clients', label: 'Clients' }}
        crumbs={[{ label: 'Dashboard', href: '/dashboard' }, { label: 'Clients', href: '/dashboard?view=clients' }, { label: client.name }]}
        actions={<ClientActions client={client} requireContact={ctx.settings.require_client_contact} projectCount={projects.length} />}
      />

      <section aria-label="Client details" className="surface-card mb-7 grid grid-cols-1 gap-5 p-5 md:grid-cols-3 md:p-6">
        <div>
          <h2 className="mb-1.5 text-xs font-bold uppercase tracking-wide text-muted-foreground">Contact</h2>
          {client.contact_number ? (
            <a href={`tel:${client.contact_number.replace(/[^\d+]/g, '')}`} className="inline-flex items-center gap-2 text-[15px] font-bold hover:underline" data-testid="client-phone">
              <Phone aria-hidden className="size-4 text-muted-foreground" />
              {client.contact_number}
            </a>
          ) : (
            <p className="text-sm text-muted-foreground">Not provided</p>
          )}
        </div>
        <div>
          <h2 className="mb-1.5 text-xs font-bold uppercase tracking-wide text-muted-foreground">Location</h2>
          {client.manual_location ? (
            <p className="flex items-start gap-2 text-[15px] font-semibold" data-testid="client-location">
              <MapPin aria-hidden className="mt-0.5 size-4 shrink-0 text-muted-foreground" />
              {client.manual_location}
            </p>
          ) : (
            <p className="text-sm text-muted-foreground">No address typed</p>
          )}
        </div>
        <div>
          <h2 className="mb-1.5 text-xs font-bold uppercase tracking-wide text-muted-foreground">Map</h2>
          {client.maps_url ? (
            <a
              href={client.maps_url}
              target="_blank"
              rel="noopener noreferrer"
              data-testid="open-in-maps"
              className="inline-flex items-center gap-2 rounded-xl bg-primary/15 px-3 py-2 text-sm font-bold text-primary hover:brightness-110 dark:text-accent"
            >
              <ExternalLink aria-hidden className="size-4" />
              Open in Google Maps
            </a>
          ) : (
            <p className="text-sm text-muted-foreground">No map link saved</p>
          )}
        </div>
      </section>

      <section aria-labelledby="client-projects">
        <div className="mb-3 flex items-center justify-between gap-3">
          <h2 id="client-projects" className="text-lg font-extrabold">
            Projects <span className="text-muted-foreground">({projects.length})</span>
          </h2>
          <Button asChild size="sm">
            <Link href={`/dashboard/projects/new?clientId=${client.id}`} data-testid="new-project-for-client">
              <Plus /> New project
            </Link>
          </Button>
        </div>
        {projects.length === 0 ? (
          <EmptyState icon={<FolderKanban />} title="No projects for this client yet" description="Create the first project to start recording values, income and expenses." />
        ) : (
          <ul role="list" className="grid grid-cols-1 gap-3 md:grid-cols-2 md:gap-4">
            {projects.map((p, i) => (
              <ProjectCard key={p.project_id} project={p} index={i} />
            ))}
          </ul>
        )}
      </section>
    </div>
  );
}
