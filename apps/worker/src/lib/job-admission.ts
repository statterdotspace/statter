import { CheckJobPayload } from '@statter/utils';

export type JobRejection = 'draining' | 'foreign-region' | 'backlog-full';

export interface AdmissionState {
  region: string;
  draining: boolean;
  inFlight: number;
  maxInFlight: number;
}

export const admitJob = (job: CheckJobPayload, state: AdmissionState): JobRejection | null => {
  if (state.draining) return 'draining';
  if (job.region !== state.region) return 'foreign-region';
  if (state.inFlight >= state.maxInFlight) return 'backlog-full';

  return null;
};
