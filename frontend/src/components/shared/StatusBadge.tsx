import { Badge, type BadgeProps } from '@/components/ui/badge';
import { cn } from '@/lib/utils';

interface StatusBadgeProps {
  status: string | boolean;
  trueLabel?: string;
  falseLabel?: string;
}

const DOT_COLORS: Record<NonNullable<BadgeProps['variant']>, string> = {
  default: 'bg-white',
  secondary: 'bg-slate-400',
  outline: 'bg-slate-400',
  success: 'bg-emerald-500',
  warning: 'bg-amber-500',
  danger: 'bg-rose-500',
  info: 'bg-indigo-500',
  neutral: 'bg-slate-400',
};

export function StatusBadge({
  status,
  trueLabel = 'Active',
  falseLabel = 'Inactive',
}: StatusBadgeProps) {
  if (typeof status === 'boolean') {
    const variant: NonNullable<BadgeProps['variant']> = status ? 'success' : 'neutral';
    return (
      <Badge variant={variant}>
        <span className={cn('h-1.5 w-1.5 rounded-full', DOT_COLORS[variant])} />
        <span>{status ? trueLabel : falseLabel}</span>
      </Badge>
    );
  }

  const normalized = status.toUpperCase();
  const variantMap: Record<string, NonNullable<BadgeProps['variant']>> = {
    ACTIVE: 'success',
    PERMANENT: 'success',
    PRESENT: 'success',
    WFO: 'info',
    WFH: 'success',
    FIELD: 'warning',
    LATE: 'warning',
    HALF_DAY: 'info',
    ABSENT: 'danger',
    PROBATION: 'warning',
    ON_LEAVE: 'warning',
    CONTRACT: 'info',
    INTERNSHIP: 'info',
    PART_TIME: 'neutral',
    RESIGNED: 'neutral',
    TERMINATED: 'danger',
    INACTIVE: 'neutral',
    PENDING: 'warning',
    APPROVED: 'success',
    REJECTED: 'danger',
    CANCELLED: 'neutral',
    ANNUAL: 'info',
    SICK: 'warning',
    MATERNITY: 'info',
    UNPAID: 'neutral',
    EMERGENCY: 'danger',
    DRAFT: 'neutral',
    PAID: 'success',
    TRAVEL: 'info',
    MEDICAL: 'danger',
    MEAL: 'warning',
    EQUIPMENT: 'info',
    OTHER: 'neutral',
    WEEKDAY: 'info',
    WEEKEND: 'warning',
    HOLIDAY: 'danger',
    AVAILABLE: 'success',
    ASSIGNED: 'info',
    MAINTENANCE: 'warning',
    RETIRED: 'neutral',
    LAPTOP: 'info',
    MONITOR: 'info',
    MOBILE: 'info',
    VEHICLE: 'warning',
    FURNITURE: 'neutral',
    NEW: 'success',
    GOOD: 'success',
    FAIR: 'warning',
    DAMAGED: 'danger',
    TODO: 'neutral',
    IN_PROGRESS: 'info',
    IN_REVIEW: 'warning',
    DONE: 'success',
    LOW: 'neutral',
    MEDIUM: 'info',
    HIGH: 'warning',
    URGENT: 'danger',
  };

  const variant = variantMap[normalized] ?? 'outline';
  const label = normalized.replace(/_/g, ' ');
  return (
    <Badge variant={variant}>
      <span className={cn('h-1.5 w-1.5 rounded-full', DOT_COLORS[variant])} />
      <span>{label}</span>
    </Badge>
  );
}
