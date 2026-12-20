import Link from 'next/link';
import { Button } from '@/components/ui/button';
import { Input, Select } from '@/components/ui/input';
import { VENDOR_CATEGORIES } from '@/lib/validations/schemas';

export interface ReportFilterValues {
  from?: string;
  to?: string;
  client?: string;
  project?: string;
  kind?: string;
  category?: string;
  q?: string;
}

/** Plain GET form: filters live in the URL, work without JS, and are shareable. */
export function ReportFilters({
  values,
  clients,
  projects,
}: {
  values: ReportFilterValues;
  clients: { id: string; name: string }[];
  projects: { project_id: string; project_name: string; client_name: string }[];
}) {
  const lbl = 'flex flex-col gap-1.5 text-[13px] font-semibold';
  return (
    <form method="get" action="/reports" aria-label="Report filters" className="surface-card mb-6 grid gap-3 p-4 sm:grid-cols-2 lg:grid-cols-4" data-testid="report-filters">
      <label className={lbl}>
        From
        <Input type="date" name="from" defaultValue={values.from ?? ''} />
      </label>
      <label className={lbl}>
        To
        <Input type="date" name="to" defaultValue={values.to ?? ''} />
      </label>
      <label className={lbl}>
        Client
        <Select name="client" defaultValue={values.client ?? ''}>
          <option value="">All clients</option>
          {clients.map((c) => (
            <option key={c.id} value={c.id}>{c.name}</option>
          ))}
        </Select>
      </label>
      <label className={lbl}>
        Project
        <Select name="project" defaultValue={values.project ?? ''}>
          <option value="">All projects</option>
          {projects.map((p) => (
            <option key={p.project_id} value={p.project_id}>{p.project_name} — {p.client_name}</option>
          ))}
        </Select>
      </label>
      <label className={lbl}>
        Transaction type
        <Select name="kind" defaultValue={values.kind ?? ''}>
          <option value="">Income and expenses</option>
          <option value="income">Income only</option>
          <option value="expense">Expenses only</option>
        </Select>
      </label>
      <label className={lbl}>
        Vendor category
        <Select name="category" defaultValue={values.category ?? ''}>
          <option value="">All categories</option>
          {VENDOR_CATEGORIES.map((c) => (
            <option key={c} value={c}>{c}</option>
          ))}
        </Select>
      </label>
      <label className={`${lbl} sm:col-span-2 lg:col-span-1`}>
        Search transactions
        <Input type="search" name="q" defaultValue={values.q ?? ''} placeholder="Purpose, payee or note" />
      </label>
      <div className="flex items-end gap-2">
        <Button type="submit" data-testid="apply-filters">Apply filters</Button>
        <Button asChild variant="ghost">
          <Link href="/reports">Reset</Link>
        </Button>
      </div>
    </form>
  );
}
