'use client';

import { formatDistanceToNowStrict } from 'date-fns';
import type { Monitor } from '@/entities';
import {
  formatDurationSeconds,
  getMonitorHealth,
  getMonitorTarget,
  isMonitorHealthAlarming,
  monitorHealthMeta,
  monitorRegionLabel,
  monitorTypeLabel,
} from '@/entities/monitor';
import { toUserBadge } from '@/entities/user';
import { useDateFormatter } from '@/shared/lib/date';

export type UptimeTone = 'good' | 'warn' | 'bad';

const uptimeTone = (pct: number): UptimeTone => {
  if (pct >= 99.9) return 'good';
  if (pct >= 99) return 'warn';
  return 'bad';
};

/**
 * Everything a monitor row or card renders, derived once: the compact status,
 * the tag list, the creator's display name and the dates.
 */
export const useMonitorRowView = (monitor: Monitor) => {
  const formatter = useDateFormatter();
  const health = getMonitorHealth(monitor);
  const lastCheckAt = monitor.lastCheck?.checkedAt ?? monitor.lastCheckAt ?? null;

  return {
    health,
    healthMeta: monitorHealthMeta[health],
    isAlarming: isMonitorHealthAlarming(health),
    typeLabel: monitorTypeLabel[monitor.type],
    target: getMonitorTarget(monitor),
    regionsLabel: (monitor.regions ?? []).map(monitorRegionLabel).join(', '),
    tags: monitor.tags,
    creator: toUserBadge(monitor.createdBy),
    createdRelative: formatDistanceToNowStrict(new Date(monitor.createdAt), { addSuffix: true }),
    createdExact: formatter.dateTime(monitor.createdAt),
    intervalLabel: formatDurationSeconds(monitor.intervalSeconds),
    lastCheck: lastCheckAt
      ? {
          relative: formatDistanceToNowStrict(new Date(lastCheckAt), { addSuffix: true }),
          exact: formatter.dateTimeSeconds(lastCheckAt),
        }
      : null,
    uptime:
      monitor.uptime30dPct !== null
        ? { pct: monitor.uptime30dPct, tone: uptimeTone(monitor.uptime30dPct) }
        : null,
  };
};

export type MonitorRowView = ReturnType<typeof useMonitorRowView>;
