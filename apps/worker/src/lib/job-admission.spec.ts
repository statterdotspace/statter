import { describe, expect, it } from '@jest/globals';
import { CheckJobPayload } from '@statter/utils';
import { admitJob, AdmissionState } from './job-admission';

const job = (region: string): CheckJobPayload => ({
  jobId: 'job-1',
  monitorId: 'monitor-1',
  workspaceId: 'workspace-1',
  url: 'https://example.com',
  type: 'https',
  region,
  timeoutMs: 10_000,
  degradedThresholdMs: null,
  queuedAt: new Date().toISOString(),
});

const state = (overrides: Partial<AdmissionState> = {}): AdmissionState => ({
  region: 'stockholm',
  draining: false,
  inFlight: 0,
  maxInFlight: 10,
  ...overrides,
});

describe('admitJob', () => {
  it('takes on a job for its own region', () => {
    expect(admitJob(job('stockholm'), state())).toBeNull();
  });

  it('refuses a job for another region', () => {
    expect(admitJob(job('new-york'), state())).toBe('foreign-region');
  });

  it('refuses once the backlog is full', () => {
    expect(admitJob(job('stockholm'), state({ inFlight: 10, maxInFlight: 10 }))).toBe('backlog-full');
  });

  it('accepts the last free slot', () => {
    expect(admitJob(job('stockholm'), state({ inFlight: 9, maxInFlight: 10 }))).toBeNull();
  });

  it('refuses everything while draining', () => {
    expect(admitJob(job('stockholm'), state({ draining: true }))).toBe('draining');
    expect(admitJob(job('new-york'), state({ draining: true }))).toBe('draining');
  });
});
