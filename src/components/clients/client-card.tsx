import Link from 'next/link';
import { ChevronRight, MapPin, Phone } from 'lucide-react';
import { Badge } from '@/components/ui/badge';
import type { ClientListItem } from '@/types/db';

export function ClientCard({ client, index = 0 }: { client: ClientListItem; index?: number }) {
  const count = client.projects[0]?.count ?? 0;
  return (
    <li className="min-w-0 animate-fade-up" style={{ animationDelay: `${Math.min(index, 8) * 40}ms` }}>
      <Link
        href={`/dashboard/clients/${client.id}`}
        data-testid="client-card"
        className="surface-card group flex items-center gap-3.5 p-4 transition-all duration-200 hover:-translate-y-0.5 hover:border-primary/40 active:scale-[0.99]"
      >
        <span aria-hidden className="grid size-12 shrink-0 place-items-center rounded-2xl bg-primary/15 text-base font-extrabold text-primary dark:text-accent">
          {client.name.trim().slice(0, 1).toUpperCase()}
        </span>
        <div className="min-w-0 flex-1">
          <h3 className="truncate text-base font-extrabold">{client.name}</h3>
          <p className="mt-0.5 flex flex-wrap items-center gap-x-3 gap-y-0.5 text-[13px] text-muted-foreground">
            {client.contact_number && (
              <span className="inline-flex items-center gap-1">
                <Phone aria-hidden className="size-3.5" />
                {client.contact_number}
              </span>
            )}
            {(client.manual_location || client.maps_url) && (
              <span className="inline-flex min-w-0 items-center gap-1">
                <MapPin aria-hidden className="size-3.5 shrink-0" />
                <span className="truncate">{client.manual_location ?? 'Map location saved'}</span>
              </span>
            )}
          </p>
        </div>
        <div className="flex shrink-0 items-center gap-2">
          {client.archived_at && <Badge>Archived</Badge>}
          <Badge tone="primary">
            {count} {count === 1 ? 'project' : 'projects'}
          </Badge>
          <ChevronRight aria-hidden className="size-4 text-muted-foreground transition-transform group-hover:translate-x-0.5" />
        </div>
      </Link>
    </li>
  );
}
