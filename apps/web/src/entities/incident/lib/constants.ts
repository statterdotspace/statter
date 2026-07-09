import type { CheckStatus } from '@/entities/check';
import type { IncidentStatus } from '../model/types';

export const incidentStatusOptions: IncidentStatus[] = ['open', 'resolved'];

export const incidentStatusClass: Record<IncidentStatus, string> = {
  open: 'border-rose-200 bg-rose-50 text-rose-700',
  resolved: 'border-emerald-200 bg-emerald-50 text-emerald-700',
};

export const incidentCauseClass: Record<string, string> = {
  down: 'border-rose-200 bg-rose-50 text-rose-700',
  degraded: 'border-amber-200 bg-amber-50 text-amber-700',
  timeout: 'border-orange-200 bg-orange-50 text-orange-700',
};
