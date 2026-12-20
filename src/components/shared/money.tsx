import { formatINR } from '@/lib/formatters/currency';
import { cn } from '@/lib/utils/cn';

/** Static money text. Negative values keep their minus sign and are tinted — never hidden. */
export function Money({ paise, className, signed, 'data-testid': testId }: { paise: number; className?: string; signed?: boolean; 'data-testid'?: string }) {
  return (
    <span data-testid={testId} data-paise={paise} className={cn('amount', paise < 0 && 'text-danger', className)}>
      {signed && paise > 0 ? '+' : ''}
      {formatINR(paise)}
    </span>
  );
}
