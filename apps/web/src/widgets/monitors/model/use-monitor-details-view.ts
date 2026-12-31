'use client';

import type { Monitor, MonitorEnvironment } from '@/entities';
import {
  formatDurationSeconds,
  monitorEnvironmentLabel,
  monitorRegionLabel,
} from '@/entities/monitor';
import { useDateFormatter } from '@/shared/lib/date';
import { useMonitorRowView } from './use-monitor-row-view';

const environmentDotClass: Record<MonitorEnvironment, string> = {
  production: 'bg-rose-500',
  staging: 'bg-amber-500',
  development: 'bg-sky-500',
};

/**
 * Everything the monitor page renders about one monitor beyond what a list
 * row shows: the property panel values and the title line. Builds on
 * `useMonitorRowView` so a monitor reads the same in the list and on its page.
 */
export const useMonitorDetailsView = (monitor: Monitor) => {
  const formatter = useDateFormatter();
  const row = useMonitorRowView(monitor);
  const isUrlTarget = monitor.type === 'http' || monitor.type === 'https';

  return {
    ...row,
    isUrlTarget,
    regionLabels: (monitor.regions ?? []).map(monitorRegionLabel),
    intervalLabel: `every ${formatDurationSeconds(monitor.intervalSeconds)}`,
    timeoutLabel: `${monitor.timeoutMs} ms`,
    thresholdsLabel: `${monitor.failureThreshold} to fail · ${monitor.recoveryThreshold} to recover`,
    environment: {
      label: monitorEnvironmentLabel[monitor.environment],
      dotClass: environmentDotClass[monitor.environment],
    },
    latencyBudgetLabel: monitor.latencyBudget?.enabled
      ? `p${monitor.latencyBudget.percentile} < ${monitor.latencyBudget.thresholdMs}ms`
      : null,
    latencyBudgetHint: monitor.latencyBudget?.enabled
      ? `An incident opens after ${monitor.latencyBudget.forConsecutiveChecks} checks above the ceiling`
      : undefined,
    lastLatencyLabel:
      (monitor.lastCheck?.latencyMs ?? monitor.lastLatencyMs) != null
        ? `${Math.round((monitor.lastCheck?.latencyMs ?? monitor.lastLatencyMs) as number)} ms`
        : null,
    updatedExact: formatter.dateTime(monitor.updatedAt),
  };
};

export type MonitorDetailsView = ReturnType<typeof useMonitorDetailsView>;
