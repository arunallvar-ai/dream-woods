import Link from 'next/link';
import { PageHeader } from '@/components/shared/page-header';
import { StatusBadge } from '@/components/shared/status-badge';
import { ProjectActions } from '@/components/projects/project-actions';
import { ProjectTabs } from '@/components/projects/project-tabs';
import { loadProject } from '@/lib/data/project';
import { listClientOptions } from '@/services/clients';
import { listGstRates, listProjectTypes } from '@/services/settings';

export async function generateMetadata({ params }: { params: Promise<{ projectId: string }> }) {
  const { projectId } = await params;
  const { financials } = await loadProject(projectId);
  return { title: financials.project_name };
}

export default async function ProjectLayout({ children, params }: { children: React.ReactNode; params: Promise<{ projectId: string }> }) {
  const { projectId } = await params;
  const { ctx, financials, row } = await loadProject(projectId);
  const [clients, types, rates] = await Promise.all([listClientOptions(ctx.db), listProjectTypes(ctx.db, { includeArchived: true }), listGstRates(ctx.db)]);
  const clientOptions = clients.some((c) => c.id === row.client_id) ? clients : [...clients, { id: row.client_id, name: financials.client_name }];
  return (
    <div>
      <PageHeader
        title={financials.project_name}
        subtitle={
          <span className="flex flex-wrap items-center gap-x-2 gap-y-1">
            <Link href={`/dashboard/clients/${financials.client_id}`} className="font-semibold text-foreground hover:underline" data-testid="project-client-link">
              {financials.client_name}
            </Link>
            {financials.project_type_name && <span>· {financials.project_type_name}</span>}
            <StatusBadge status={financials.status} />
          </span>
        }
        back={{ href: '/dashboard?view=projects', label: 'Projects' }}
        crumbs={[{ label: 'Dashboard', href: '/dashboard' }, { label: 'Projects', href: '/dashboard?view=projects' }, { label: financials.project_name }]}
        actions={
          <ProjectActions
            project={row}
            clients={clientOptions}
            projectTypes={types}
            gstRates={rates}
            gstAllowed={ctx.settings.gst_on_finalised_enabled}
            hasHistory={financials.additional_count > 0 || financials.income_paise > 0 || financials.expense_paise > 0}
          />
        }
        className="mb-4"
      />
      <ProjectTabs projectId={projectId} />
      {children}
    </div>
  );
}
