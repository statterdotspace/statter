import { formatDaysRemaining } from '@/entities/ssl';
import type { StatusDotMeta } from '@/shared/ui/list-meta';

/** Days left as a status dot: the same ladder as `sslExpiryClass`, minus the pill. */
export const sslExpiryMeta = (daysRemaining: number | null): StatusDotMeta => {
  const label = formatDaysRemaining(daysRemaining);

  if (daysRemaining === null) {
    return { label, dotClass: 'bg-muted-foreground/40', textClass: 'text-muted-foreground' };
  }
  if (daysRemaining <= 7) {
    return { label, dotClass: 'bg-rose-500', textClass: 'text-rose-600 dark:text-rose-400' };
  }
  if (daysRemaining <= 14) {
    return { label, dotClass: 'bg-orange-500', textClass: 'text-orange-600 dark:text-orange-400' };
  }
  if (daysRemaining <= 30) {
    return { label, dotClass: 'bg-amber-500', textClass: 'text-amber-600 dark:text-amber-400' };
  }
  return { label, dotClass: 'bg-emerald-500', textClass: 'text-muted-foreground' };
};

/** The grade letter as a small chip, coloured by `sslGradeClass`. */
export const sslGradeChipClass =
  'inline-flex h-5 items-center rounded-md border px-1.5 text-[11px] leading-none font-semibold tabular-nums';
