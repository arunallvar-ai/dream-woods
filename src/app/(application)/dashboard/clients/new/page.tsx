import type { Metadata } from 'next';
import { ClientForm } from '@/components/clients/client-form';
import { PageHeader } from '@/components/shared/page-header';
import { requireContext } from '@/lib/auth/context';

export const metadata: Metadata = { title: 'Add client' };

export default async function NewClientPage() {
  const ctx = await requireContext();
  return (
    <div className="mx-auto max-w-2xl">
      <PageHeader
        title="Add client"
        subtitle="Clients are the starting point — each can have many projects."
        back={{ href: '/dashboard?view=clients', label: 'Clients' }}
        crumbs={[{ label: 'Dashboard', href: '/dashboard' }, { label: 'Clients', href: '/dashboard?view=clients' }, { label: 'Add client' }]}
      />
      <div className="surface-card p-5 md:p-7">
        <ClientForm requireContact={ctx.settings.require_client_contact} />
      </div>
    </div>
  );
}
