import { ExternalLink, MapPin, Phone } from 'lucide-react';
import { RecordExpenseButton, RecordIncomeButton } from '@/components/finance/record-buttons';
import { FinancialSummary } from '@/components/finance/financial-summary';
import { Money } from '@/components/shared/money';
import { getFinanceFormOptions } from '@/lib/data/options';
import { loadProject } from '@/lib/data/project';
import { formatRateBps } from '@/lib/financial/gst';

function Detail({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div className="min-w-0">
      <dt className="text-xs font-bold uppercase tracking-wide text-muted-foreground">{label}</dt>
      <dd className="mt-1 text-[15px] font-semibold">{children}</dd>
    </div>
  );
}

export default async function ProjectOverviewPage({ params }: { params: Promise<{ projectId: string }> }) {
  const { projectId } = await params;
  const { ctx, financials: f, client } = await loadProject(projectId);
  const options = await getFinanceFormOptions(ctx.db);
  return (
    <div className="flex flex-col gap-5">
      <div className="flex flex-wrap gap-2">
        <RecordIncomeButton clients={options.clients} projects={options.projects} defaults={{ clientId: f.client_id, projectId }} />
        <RecordExpenseButton vendors={options.vendors} projects={options.projects} defaultProjectId={projectId} />
      </div>

      <FinancialSummary project={f} />

      <section aria-labelledby="details-heading" className="surface-card p-5 md:p-6">
        <h2 id="details-heading" className="mb-4 text-lg font-extrabold">
          Project details
        </h2>
        <dl className="grid gap-x-8 gap-y-5 sm:grid-cols-2 lg:grid-cols-3">
          <Detail label="Client contact">
            {client.contact_number ? (
              <a className="inline-flex items-center gap-1.5 hover:underline" href={`tel:${client.contact_number.replace(/[^\d+]/g, '')}`}>
                <Phone aria-hidden className="size-3.5 text-muted-foreground" />
                {client.contact_number}
              </a>
            ) : (
              <span className="font-normal text-muted-foreground">Not provided</span>
            )}
          </Detail>
          <Detail label="Location">
            <span className="flex flex-col gap-1.5">
              {client.manual_location ? (
                <span className="flex items-start gap-1.5">
                  <MapPin aria-hidden className="mt-0.5 size-3.5 shrink-0 text-muted-foreground" />
                  {client.manual_location}
                </span>
              ) : null}
              {client.maps_url ? (
                <a href={client.maps_url} target="_blank" rel="noopener noreferrer" className="inline-flex w-fit items-center gap-1.5 text-primary hover:underline dark:text-accent" data-testid="project-open-maps">
                  <ExternalLink aria-hidden className="size-3.5" /> Open in Google Maps
                </a>
              ) : null}
              {!client.manual_location && !client.maps_url && <span className="font-normal text-muted-foreground">Not provided</span>}
            </span>
          </Detail>
          <Detail label="Project type">{f.project_type_name ?? <span className="font-normal text-muted-foreground">—</span>}</Detail>
          <Detail label="Proposal value">
            <Money paise={f.proposal_paise} data-testid="detail-proposal" />
          </Detail>
          <Detail label="Finalised value">
            <Money paise={f.finalised_total_paise} data-testid="detail-finalised" />
            <span className="mt-0.5 block text-xs font-normal text-muted-foreground">
              {f.gst_enabled ? `Base incl. GST ${formatRateBps(f.gst_rate_bps)}` : 'No GST on base'}
            </span>
          </Detail>
          <Detail label="Additional work">
            <Money paise={f.additional_base_paise + f.additional_gst_paise} data-testid="detail-additional" />
            <span className="mt-0.5 block text-xs font-normal text-muted-foreground">
              {f.additional_count} {f.additional_count === 1 ? 'entry' : 'entries'}
            </span>
          </Detail>
        </dl>
      </section>
    </div>
  );
}
