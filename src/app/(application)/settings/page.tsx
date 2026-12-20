import type { Metadata } from 'next';
import Link from 'next/link';
import { Palette, Percent, SlidersHorizontal, Tags, Users } from 'lucide-react';
import { AppearanceSettings } from '@/components/settings/appearance-settings';
import { GstSettings } from '@/components/settings/gst-settings';
import { PreferencesSettings } from '@/components/settings/preferences-settings';
import { ProjectTypesSettings } from '@/components/settings/project-types-settings';
import { AddVendorButton, VendorRowItem } from '@/components/settings/vendors-settings';
import { EmptyState } from '@/components/shared/empty-state';
import { PageHeader } from '@/components/shared/page-header';
import { Pagination, parsePage } from '@/components/shared/pagination';
import { SearchField } from '@/components/shared/search-field';
import { requireContext } from '@/lib/auth/context';
import { cn } from '@/lib/utils/cn';
import { VENDOR_CATEGORIES } from '@/lib/validations/schemas';
import { listGstRates, listProjectTypes } from '@/services/settings';
import { listVendors } from '@/services/vendors';

export const metadata: Metadata = { title: 'Settings' };

const TABS = [
  { id: 'project-types', label: 'Project types', icon: Tags },
  { id: 'vendors', label: 'Vendors', icon: Users },
  { id: 'gst', label: 'GST', icon: Percent },
  { id: 'appearance', label: 'Appearance', icon: Palette },
  { id: 'preferences', label: 'Preferences', icon: SlidersHorizontal },
] as const;
type TabId = (typeof TABS)[number]['id'];
const first = (v: string | string[] | undefined) => (Array.isArray(v) ? v[0] : v);

export default async function SettingsPage({ searchParams }: { searchParams: Promise<{ [k: string]: string | string[] | undefined }> }) {
  const ctx = await requireContext();
  const sp = await searchParams;
  const tab: TabId = TABS.find((t) => t.id === first(sp.tab))?.id ?? 'project-types';

  return (
    <div>
      <PageHeader title="Settings" subtitle="Configure how Dream Woods works for you." />
      <nav aria-label="Settings sections" className="-mx-4 mb-6 overflow-x-auto px-4 md:mx-0 md:px-0">
        <ul className="flex w-max min-w-full gap-1 rounded-2xl bg-surface p-1 md:w-fit">
          {TABS.map(({ id, label, icon: Icon }) => (
            <li key={id}>
              <Link
                href={`/settings?tab=${id}`}
                aria-current={tab === id ? 'page' : undefined}
                data-testid={`settings-tab-${id}`}
                className={cn(
                  'flex items-center gap-2 whitespace-nowrap rounded-xl px-4 py-2 text-sm font-bold transition-all active:scale-[0.97]',
                  tab === id ? 'bg-card text-foreground shadow-sm' : 'text-muted-foreground hover:text-foreground',
                )}
              >
                <Icon aria-hidden className="size-4" />
                {label}
              </Link>
            </li>
          ))}
        </ul>
      </nav>

      <div className="max-w-3xl">
        {tab === 'project-types' && <ProjectTypesSettings types={await listProjectTypes(ctx.db, { includeArchived: true })} />}
        {tab === 'vendors' && <VendorsTab sp={sp} />}
        {tab === 'gst' && <GstSettings rates={await listGstRates(ctx.db)} settings={ctx.settings} />}
        {tab === 'appearance' && <AppearanceSettings />}
        {tab === 'preferences' && <PreferencesSettings settings={ctx.settings} workspaceName={ctx.workspaceName} />}
      </div>
    </div>
  );
}

async function VendorsTab({ sp }: { sp: { [k: string]: string | string[] | undefined } }) {
  const ctx = await requireContext();
  const q = first(sp.q);
  const category = VENDOR_CATEGORIES.find((c) => c === first(sp.category));
  const showArchived = first(sp.archived) === '1';
  const page = parsePage(sp.page);
  const pageSize = 20;
  const { rows, total } = await listVendors(ctx.db, { q, category, includeArchived: showArchived, page, pageSize });
  const base = (extra: Record<string, string | undefined>) => {
    const p = new URLSearchParams({ tab: 'vendors' });
    if (q) p.set('q', q);
    for (const [k, v] of Object.entries(extra)) if (v) p.set(k, v);
    return `/settings?${p}`;
  };
  return (
    <section aria-labelledby="v-h" className="flex flex-col gap-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 id="v-h" className="text-lg font-extrabold">
            Vendors &amp; contractors
          </h2>
          <p className="text-sm text-muted-foreground">One directory, selectable when recording expenses.</p>
        </div>
        <AddVendorButton />
      </div>
      <SearchField placeholder="Search vendors by name, phone or address" label="Search vendors" />
      <div className="-mx-4 flex gap-2 overflow-x-auto px-4 pb-1 md:mx-0 md:px-0" role="group" aria-label="Filter by category">
        {[undefined, ...VENDOR_CATEGORIES].map((c) => (
          <Link
            key={c ?? 'all'}
            href={base({ category: c, archived: showArchived ? '1' : undefined })}
            aria-current={category === c ? 'true' : undefined}
            className={cn('shrink-0 rounded-full border px-3.5 py-1.5 text-[13px] font-bold transition-colors', category === c ? 'border-primary bg-primary text-primary-foreground' : 'border-border bg-card text-muted-foreground hover:text-foreground')}
          >
            {c ?? 'All'}
          </Link>
        ))}
      </div>
      <Link href={base({ category, archived: showArchived ? undefined : '1' })} className="w-fit rounded-lg px-1 text-sm font-bold text-primary hover:underline dark:text-accent">
        {showArchived ? 'Hide archived' : 'Show archived'}
      </Link>
      {rows.length === 0 ? (
        <EmptyState icon={<Users />} title={q || category ? 'No vendors match your search' : 'No vendors yet'} description={q || category ? 'Try a different search or category.' : 'Add carpenters, electricians, suppliers and other payees.'} />
      ) : (
        <ul role="list" className="surface-card divide-y divide-border overflow-hidden">
          {rows.map((v) => (
            <VendorRowItem key={v.id} vendor={v} />
          ))}
        </ul>
      )}
      <Pagination page={page} pageSize={pageSize} total={total} pathname="/settings" searchParams={{ tab: 'vendors', q, category, archived: showArchived ? '1' : undefined }} />
    </section>
  );
}
