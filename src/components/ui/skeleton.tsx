import { cn } from '@/lib/utils/cn';

export function Skeleton({ className, ...props }: React.ComponentProps<'div'>) {
  return <div aria-hidden data-slot="skeleton" className={cn('animate-shimmer rounded-lg bg-surface', className)} {...props} />;
}
