import type { Metadata } from 'next';
import Link from 'next/link';
import { ArrowDownLeft, ArrowUpRight, FolderKanban, Plus, Users } from 'lucide-react';
import { ClientCard } from '@/components/clients/client-card';
import { QuickActions } from '@/components/dashboard/quick-actions';
import { StatCard } from '@/components/dashboard/stat-card';
import { AnimatedCount, AnimatedMoney } from '@/components/shared/animated-number';
import { EmptyState } from '@/components/shared/empty-state';
import { Pagination, parsePage } from '@/components/shared/pagination';
import { SearchField } from '@/components/shared/search-field';
import { ProjectCard } from '@/components/projects/project-card';
import { Button } from '@/components/ui/button';
import { Wordmark } from '@/components/layout/logo';
import { requireContext } from '@/lib/auth/context';
import { getFinanceFormOptions } from '@/lib/data/options';
import { formatLongDate, greetingFor } from '@/lib/formatters/date';
import { cn } from '@/lib/utils/cn';
import { PROJECT_STATUSES, PROJECT_STATUS_LABEL, type ProjectStatus } from '@/lib/validations/schemas';
import { listClients } from '@/services/clients';
import { listProjects, listRecentProjects } from '@/services/projects';
import { getDashboardTotals } from '@/services/reports';

export const metadata: Metadata = { title: 'Dashboard' };

type SP = Promise<{ [k: string]: string | string[] | undefined }>;
const first = (v: string | string[] | undefined) => (Array.isArray(v) ? v[0] : v);
const VIEWS = [
  { id: 'overview', label: 'Overview' },
  { id: 'clients', label: 'Clients' },
  { id: 'projects', label: 'Projects' },
] as const;

function ViewTabs({ active }: { active: string }) {
  return (
    <nav aria-label="Dashboard sections" className="mb-5 flex gap-1 rounded-2xl bg-surface p-1 md:w-fit">
      {VIEWS.map((v) => (
        <Link
          key={v.id}
          href={v.id === 'overview' ? '/dashboard' : `/dashboard?view=${v.id}`}
          aria-current={active === v.id ? 'page' : undefined}
          className={cn(
            'flex-1 rounded-xl px-5 py-2 text-center text-sm font-bold transition-all active:scale-[0.97] md:flex-none',
            active === v.id ? 'bg-card text-foreground shadow-sm' : 'text-muted-foreground hover:text-foreground',
          )}
        >
          {v.label}
        </Link>
      ))}
    </nav>
  );
}

export default async function DashboardPage({ searchParams }: { searchParams: SP }) {
  const ctx = await requireContext();
  const sp = await searchParams;
  const view = (['clients', 'projects'] as const).find((v) => v === first(sp.view)) ?? 'overview';
  const q = first(sp.q);
  const page = parsePage(sp.page);

  return (
    <div>
      <header className="mb-6 flex items-center justify-between gap-4">
        <div>
          <Wordmark className="mb-3 hidden md:flex" />
          <p className="text-sm font-medium text-muted-foreground">{formatLongDate()}</p>
          <h1 className="text-2xl font-extrabold tracking-tight md:text-3xl" data-testid="welcome">
            {greetingFor()}, {ctx.fullName.split(' ')[0]}
          </h1>
        </div>
      </header>

      <ViewTabs active={view} />

      {view === 'overview' && <Overview />}
      {view === 'clients' && <ClientsView q={q} page={page} />}
      {view === 'projects' && <ProjectsView q={q} page={page} status={PROJECT_STATUSES.find((s) => s === first(sp.status))} />}
    </div>
  );
}

async function Overview() {
  const ctx = await requireContext();
  const [totals, recent, options] = await Promise.all([getDashboardTotals(ctx.db), listRecentProjects(ctx.db, 5), getFinanceFormOptions(ctx.db)]);
  return (
    <div className="flex flex-col gap-7">
      <section aria-label="Key figures" className="grid grid-cols-2 gap-3 md:grid-cols-4 md:gap-4">
        <StatCard title="Active Projects" icon={<FolderKanban />} tone="primary" href="/dashboard?view=projects&status=active" index={0} testId="stat-active-projects">
          <AnimatedCount value={totals.active_projects} data-testid="stat-active-projects-value" />
        </StatCard>
        <StatCard title="Total Clients" icon={<Users />} tone="neutral" href="/dashboard?view=clients" index={1} testId="stat-total-clients">
          <AnimatedCount value={totals.total_clients} data-testid="stat-total-clients-value" />
        </StatCard>
        <StatCard title="Income Received" icon={<ArrowDownLeft />} tone="income" index={2} testId="stat-income">
          <AnimatedMoney paise={totals.income_paise} data-testid="stat-income-value" />
        </StatCard>
        <StatCard title="Total Expenses" icon={<ArrowUpRight />} tone="expense" index={3} testId="stat-expenses">
          <AnimatedMoney paise={totals.expense_paise} data-testid="stat-expenses-value" />
        </StatCard>
      </section>

      <QuickActions clients={options.clients} projects={options.projects} vendors={options.vendors} />

      <section aria-labelledby="recent-heading">
        <div className="mb-3 flex items-center justify-between">
          <h2 id="recent-heading" className="text-lg font-extrabold">
            Recent projects
          </h2>
          <Link href="/dashboard?view=projects" className="rounded-lg px-1 text-sm font-bold text-primary hover:underline dark:text-accent">
            View all
          </Link>
        </div>
        {recent.length === 0 ? (
          <EmptyState
            icon={<FolderKanban />}
            title="No projects yet"
            description="Add a client first, then create their project to start tracking value, income and expenses."
            action={
              <Button asChild>
                <Link href="/dashboard/clients/new">
                  <Plus /> Add your first client
                </Link>
              </Button>
            }
          />
        ) : (
          <ul role="list" className="grid grid-cols-1 gap-3 md:grid-cols-2 md:gap-4">
            {recent.map((p, i) => (
              <ProjectCard key={p.project_id} project={p} index={i} />
            ))}
          </ul>
        )}
      </section>
    </div>
  );
}

async function ClientsView({ q, page }: { q?: string; page: number }) {
  const ctx = await requireContext();
  const pageSize = 20;
  const { rows, total } = await listClients(ctx.db, { q, page, pageSize });
  return (
    <section aria-label="Clients">
      <div className="mb-4 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <SearchField placeholder="Search clients by name, phone or place" label="Search clients" className="sm:w-96" />
        <Button asChild>
          <Link href="/dashboard/clients/new" data-testid="add-client">
            <Plus /> Add client
          </Link>
        </Button>
      </div>
      {rows.length === 0 ? (
        q ? (
          <EmptyState icon={<Users />} title="No clients match your search" description={`Nothing found for “${q}”. Try a different name, number or place.`} />
        ) : (
          <EmptyState
            icon={<Users />}
            title="No clients yet"
            description="Clients are where everything starts. Add one to create projects and record payments."
            action={
              <Button asChild>
                <Link href="/dashboard/clients/new">
                  <Plus /> Add client
                </Link>
              </Button>
            }
          />
        )
      ) : (
        <ul role="list" className="grid grid-cols-1 gap-3 md:grid-cols-2">
          {rows.map((c, i) => (
            <ClientCard key={c.id} client={c} index={i} />
          ))}
        </ul>
      )}
      <Pagination page={page} pageSize={pageSize} total={total} pathname="/dashboard" searchParams={{ view: 'clients', q }} />
    </section>
  );
}

async function ProjectsView({ q, page, status }: { q?: string; page: number; status?: ProjectStatus }) {
  const ctx = await requireContext();
  const pageSize = 20;
  const { rows, total } = await listProjects(ctx.db, { q, page, pageSize, status });
  return (
    <section aria-label="Projects">
      <div className="mb-3 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <SearchField placeholder="Search projects or clients" label="Search projects" className="sm:w-96" />
        <Button asChild>
          <Link href="/dashboard/projects/new" data-testid="add-project">
            <Plus /> New project
          </Link>
        </Button>
      </div>
      <div className="-mx-4 mb-4 flex gap-2 overflow-x-auto px-4 pb-1 md:mx-0 md:px-0" role="group" aria-label="Filter by status">
        {[{ id: undefined, label: 'All' }, ...PROJECT_STATUSES.map((s) => ({ id: s, label: PROJECT_STATUS_LABEL[s] }))].map((s) => {
          const params = new URLSearchParams({ view: 'projects' });
          if (q) params.set('q', q);
          if (s.id) params.set('status', s.id);
          const active = status === s.id;
          return (
            <Link
              key={s.label}
              href={`/dashboard?${params}`}
              aria-current={active ? 'true' : undefined}
              className={cn('shrink-0 rounded-full border px-3.5 py-1.5 text-[13px] font-bold transition-colors', active ? 'border-primary bg-primary text-primary-foreground' : 'border-border bg-card text-muted-foreground hover:text-foreground')}
            >
              {s.label}
            </Link>
          );
        })}
      </div>
      {rows.length === 0 ? (
        <EmptyState
          icon={<FolderKanban />}
          title={q || status ? 'No projects match your filters' : 'No projects yet'}
          description={q || status ? 'Try clearing the search or the status filter.' : 'Create a project for one of your clients to begin.'}
          action={
            !q && !status ? (
              <Button asChild>
                <Link href="/dashboard/projects/new">
                  <Plus /> New project
                </Link>
              </Button>
            ) : undefined
          }
        />
      ) : (
        <ul role="list" className="grid grid-cols-1 gap-3 md:grid-cols-2 md:gap-4">
          {rows.map((p, i) => (
            <ProjectCard key={p.project_id} project={p} index={i} />
          ))}
        </ul>
      )}
      <Pagination page={page} pageSize={pageSize} total={total} pathname="/dashboard" searchParams={{ view: 'projects', q, status }} />
    </section>
  );
}
