import type { IncidentStatus } from '../model/types';

export const incidentStatusOptions: IncidentStatus[] = ['down', 'degraded', 'timeout'];

export const incidentStatusClass: Record<IncidentStatus, string> = {
  down: 'border-rose-200 bg-rose-50 text-rose-700',
  degraded: 'border-amber-200 bg-amber-50 text-amber-700',
  timeout: 'border-orange-200 bg-orange-50 text-orange-700',
};
