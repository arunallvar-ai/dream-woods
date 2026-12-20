import { Badge } from '@/components/ui/badge';
import { PROJECT_STATUS_LABEL, type ProjectStatus } from '@/lib/validations/schemas';

const TONE = { active: 'income', on_hold: 'pending', completed: 'primary', cancelled: 'neutral' } as const;

export function StatusBadge({ status }: { status: ProjectStatus }) {
  return <Badge tone={TONE[status]}>{PROJECT_STATUS_LABEL[status]}</Badge>;
}
