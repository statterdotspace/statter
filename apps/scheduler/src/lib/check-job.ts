import { randomUUID } from 'crypto';
import { MonitorOrm } from '@statter/database';
import { CheckJobPayload } from '@statter/utils';

export interface DueMonitor {
  monitor: MonitorOrm;
  regions: string[];
}

export const buildCheckJob = (
  monitor: MonitorOrm,
  region: string,
  queuedAt: Date
): CheckJobPayload => ({
  jobId: randomUUID(),
  monitorId: monitor.id,
  workspaceId: monitor.workspaceId,
  url: monitor.url ?? null,
  type: monitor.type,
  region,
  timeoutMs: monitor.timeoutMs,
  expectedStatus: monitor.expectedStatus ?? null,
  degradedThresholdMs: monitor.degradedThresholdMs ?? null,
  latencyBudget:
    monitor.latencyBudget?.enabled === true
      ? {
          percentile: monitor.latencyBudget.percentile,
          thresholdMs: monitor.latencyBudget.thresholdMs,
          forConsecutiveChecks: monitor.latencyBudget.forConsecutiveChecks,
        }
      : null,
  config: monitor.config ?? null,
  queuedAt: queuedAt.toISOString(),
});

export const groupJobsByRegion = (
  dueMonitors: DueMonitor[],
  queuedAt: Date
): Map<string, CheckJobPayload[]> => {
  const jobsByRegion = new Map<string, CheckJobPayload[]>();

  for (const { monitor, regions } of dueMonitors) {
    for (const region of regions) {
      const job = buildCheckJob(monitor, region, queuedAt);
      const regionJobs = jobsByRegion.get(region);

      if (regionJobs) regionJobs.push(job);
      else jobsByRegion.set(region, [job]);
    }
  }

  return jobsByRegion;
};

export const toDueMonitors = (monitors: MonitorOrm[]): DueMonitor[] =>
  monitors.map((monitor) => ({ monitor, regions: [...new Set(monitor.regions ?? [])] }));
