import { Skeleton } from '@/components/ui/skeleton';

export default function DashboardLoading() {
  return (
    <div aria-busy="true" aria-label="Loading dashboard" role="status">
      <Skeleton className="mb-2 h-4 w-40" />
      <Skeleton className="mb-6 h-9 w-64" />
      <Skeleton className="mb-5 h-11 w-72 rounded-2xl" />
      <div className="grid grid-cols-2 gap-3 md:grid-cols-4 md:gap-4">
        {Array.from({ length: 4 }).map((_, i) => (
          <Skeleton key={i} className="h-28 rounded-[var(--radius-xl)]" />
        ))}
      </div>
      <div className="mt-7 grid grid-cols-3 gap-3">
        {Array.from({ length: 3 }).map((_, i) => (
          <Skeleton key={i} className="h-24 rounded-[var(--radius-xl)]" />
        ))}
      </div>
      <Skeleton className="mb-3 mt-8 h-6 w-40" />
      <div className="grid gap-3 md:grid-cols-2">
        {Array.from({ length: 4 }).map((_, i) => (
          <Skeleton key={i} className="h-32 rounded-[var(--radius-xl)]" />
        ))}
      </div>
    </div>
  );
}
