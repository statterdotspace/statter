import { randomUUID } from 'crypto';
import { MonitorOrm } from '@statter/database';
import { CheckJobPayload, isDatabaseMonitorType, isSealedSecret, openSecret } from '@statter/utils';

export interface DueMonitor {
  monitor: MonitorOrm;
  regions: string[];
}

export const openJobConfig = (
  monitor: MonitorOrm,
  secretsKey: string | undefined
): Record<string, unknown> | null => {
  const config = monitor.config ?? null;
  if (!config || !isDatabaseMonitorType(monitor.type)) return config;

  const { password, ...rest } = config;
  if (!isSealedSecret(password)) return rest;

  try {
    return { ...rest, password: openSecret(password, secretsKey) };
  } catch {
    return { ...rest, passwordUnreadable: true };
  }
};

export const buildCheckJob = (
  monitor: MonitorOrm,
  region: string,
  queuedAt: Date,
  secretsKey?: string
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
  config: openJobConfig(monitor, secretsKey),
  queuedAt: queuedAt.toISOString(),
});

export const groupJobsByRegion = (
  dueMonitors: DueMonitor[],
  queuedAt: Date,
  secretsKey?: string
): Map<string, CheckJobPayload[]> => {
  const jobsByRegion = new Map<string, CheckJobPayload[]>();

  for (const { monitor, regions } of dueMonitors) {
    for (const region of regions) {
      const job = buildCheckJob(monitor, region, queuedAt, secretsKey);
      const regionJobs = jobsByRegion.get(region);

      if (regionJobs) regionJobs.push(job);
      else jobsByRegion.set(region, [job]);
    }
  }

  return jobsByRegion;
};

export const toDueMonitors = (monitors: MonitorOrm[]): DueMonitor[] =>
  monitors.map((monitor) => ({ monitor, regions: [...new Set(monitor.regions ?? [])] }));
