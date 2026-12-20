import { Skeleton } from '@/components/ui/skeleton';

export default function Loading() {
  return (
    <div aria-busy="true" aria-label="Loading settings">
      <Skeleton className="mb-6 h-9 w-40" />
      <Skeleton className="mb-6 h-12 w-full max-w-xl rounded-2xl" />
      <Skeleton className="h-64 w-full max-w-3xl rounded-2xl" />
    </div>
  );
}
