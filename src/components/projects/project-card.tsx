import Link from 'next/link';
import { ChevronRight } from 'lucide-react';
import { ProgressBar } from '@/components/ui/progress';
import { Money } from '@/components/shared/money';
import { StatusBadge } from '@/components/shared/status-badge';
import { percentOf } from '@/lib/financial/summary';
import { formatPercent } from '@/lib/formatters/currency';
import type { ProjectFinancialsRow } from '@/types/db';

export function ProjectCard({ project, index = 0 }: { project: ProjectFinancialsRow; index?: number }) {
  const pct = percentOf(project.income_paise, project.total_value_paise);
  return (
    <li className="min-w-0 animate-fade-up" style={{ animationDelay: `${Math.min(index, 8) * 40}ms` }}>
      <Link
        href={`/dashboard/projects/${project.project_id}`}
        data-testid="project-card"
        className="surface-card group flex flex-col gap-3 p-4 transition-all duration-200 hover:-translate-y-0.5 hover:border-primary/40 active:scale-[0.99] md:p-5"
      >
        <div className="flex items-start justify-between gap-3">
          <div className="min-w-0">
            <h3 className="truncate text-base font-extrabold">{project.project_name}</h3>
            <p className="mt-0.5 truncate text-[13px] text-muted-foreground">
              {project.client_name}
              {project.project_type_name ? ` · ${project.project_type_name}` : ''}
            </p>
          </div>
          <div className="flex shrink-0 items-center gap-2">
            <StatusBadge status={project.status} />
            <ChevronRight aria-hidden className="size-4 text-muted-foreground transition-transform group-hover:translate-x-0.5" />
          </div>
        </div>
        <div className="flex items-end justify-between gap-3">
          <div>
            <p className="text-xs font-medium text-muted-foreground">Project value</p>
            <p className="text-lg font-extrabold">
              <Money paise={project.total_value_paise} />
            </p>
          </div>
          <p className="text-right text-xs font-medium text-muted-foreground">
            Collected <span className="amount ml-1 text-sm font-extrabold text-income">{formatPercent(pct)}</span>
          </p>
        </div>
        <ProgressBar size="sm" value={pct} tone="income" label={`${project.project_name} collection`} />
      </Link>
    </li>
  );
}
