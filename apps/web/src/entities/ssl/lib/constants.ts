import type { SslGrade } from '../model/types';

export const sslGradeClass: Record<SslGrade, string> = {
  'A+': 'border-emerald-200 bg-emerald-50 text-emerald-700',
  A: 'border-emerald-200 bg-emerald-50 text-emerald-700',
  B: 'border-lime-200 bg-lime-50 text-lime-700',
  C: 'border-amber-200 bg-amber-50 text-amber-700',
  D: 'border-orange-200 bg-orange-50 text-orange-700',
  F: 'border-rose-200 bg-rose-50 text-rose-700',
};

/**
 * The warning ladder the checker walks: the early rungs are a nudge, the last
 * two open an incident that can page the on-call.
 */
export const SSL_WARN_THRESHOLDS = [30, 14, 7, 1] as const;

/** Colour for "days remaining", matching how urgent that number actually is. */
export const sslExpiryClass = (daysRemaining: number | null): string => {
  if (daysRemaining === null) return 'border-neutral-200 bg-neutral-50 text-neutral-600';
  if (daysRemaining < 0) return 'border-rose-200 bg-rose-50 text-rose-700';
  if (daysRemaining <= 7) return 'border-rose-200 bg-rose-50 text-rose-700';
  if (daysRemaining <= 14) return 'border-orange-200 bg-orange-50 text-orange-700';
  if (daysRemaining <= 30) return 'border-amber-200 bg-amber-50 text-amber-700';
  return 'border-emerald-200 bg-emerald-50 text-emerald-700';
};

export const formatDaysRemaining = (daysRemaining: number | null): string => {
  if (daysRemaining === null) return 'Unknown';
  if (daysRemaining < 0) return `Expired ${Math.abs(daysRemaining)}d ago`;
  if (daysRemaining === 0) return 'Expires today';
  return `${daysRemaining}d left`;
};
