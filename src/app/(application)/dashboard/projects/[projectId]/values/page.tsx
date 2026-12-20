import { AdditionalWorkList } from '@/components/projects/additional-work-list';
import { Money } from '@/components/shared/money';
import { loadProject } from '@/lib/data/project';
import { formatRateBps } from '@/lib/financial/gst';
import { listAdditionalWork } from '@/services/additional-work';
import { listGstRates } from '@/services/settings';

export const metadata = { title: 'Values & additional work' };

function Row({ label, children, strong, testId }: { label: React.ReactNode; children: React.ReactNode; strong?: boolean; testId?: string }) {
  return (
    <div className={strong ? 'flex items-baseline justify-between gap-4 border-t border-border pt-2.5 text-[15px] font-extrabold' : 'flex items-baseline justify-between gap-4 text-sm'}>
      <dt className={strong ? '' : 'text-muted-foreground'}>{label}</dt>
      <dd className="amount text-right font-semibold" data-testid={testId}>
        {children}
      </dd>
    </div>
  );
}

export default async function ProjectValuesPage({ params }: { params: Promise<{ projectId: string }> }) {
  const { projectId } = await params;
  const { ctx, financials: f } = await loadProject(projectId);
  const [entries, rates] = await Promise.all([listAdditionalWork(ctx.db, projectId), listGstRates(ctx.db)]);
  const additionalTotal = f.additional_base_paise + f.additional_gst_paise;
  return (
    <div className="flex flex-col gap-6">
      <div className="grid gap-4 md:grid-cols-2">
        <section aria-labelledby="proposal-h" className="surface-card p-5">
          <h2 id="proposal-h" className="text-sm font-bold text-muted-foreground">
            Proposal value
          </h2>
          <p className="mt-2 text-2xl font-extrabold">
            <Money paise={f.proposal_paise} data-testid="values-proposal" />
          </p>
          <p className="mt-2 text-xs text-muted-foreground">The initial quote. Kept for reference — never added to the project total.</p>
        </section>
        <section aria-labelledby="finalised-h" className="surface-card p-5">
          <h2 id="finalised-h" className="text-sm font-bold text-muted-foreground">
            Finalised value
          </h2>
          <dl className="mt-3 flex flex-col gap-2">
            <Row label="Finalised base value">
              <Money paise={f.finalised_base_paise} data-testid="values-finalised-base" />
            </Row>
            <Row label={f.gst_enabled ? `GST at ${formatRateBps(f.gst_rate_bps)}` : 'GST'}>
              <Money paise={f.finalised_gst_paise} data-testid="values-finalised-gst" />
            </Row>
            <Row label="Finalised value incl. GST" strong>
              <Money paise={f.finalised_total_paise} data-testid="values-finalised-total" />
            </Row>
          </dl>
        </section>
      </div>

      <AdditionalWorkList projectId={projectId} entries={entries} gstRates={rates} gstAllowed={ctx.settings.gst_on_additional_work_enabled} />

      <section aria-labelledby="total-h" className="hero-card p-5 md:p-6">
        <h2 id="total-h" className="text-sm font-semibold text-white/90">
          How the project total is calculated
        </h2>
        <dl className="mt-3 flex flex-col gap-2 text-white [&_dt]:text-white/90">
          <Row label="Finalised value incl. GST">
            <Money paise={f.finalised_total_paise} className="text-white" />
          </Row>
          <Row label={`Additional work incl. GST (${f.additional_count})`}>
            <Money paise={additionalTotal} className="text-white" data-testid="values-additional-total" />
          </Row>
          <div className="mt-1 flex items-baseline justify-between gap-4 border-t border-white/25 pt-3">
            <dt className="text-base font-extrabold !text-white">Total project value</dt>
            <dd className="amount text-2xl font-extrabold">
              <Money paise={f.total_value_paise} className="text-white" data-testid="values-total" />
            </dd>
          </div>
        </dl>
      </section>
    </div>
  );
}
