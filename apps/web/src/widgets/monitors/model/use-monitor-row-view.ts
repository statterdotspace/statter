'use client';

import { formatDistanceToNowStrict } from 'date-fns';
import type { Monitor } from '@/entities';
import {
  getMonitorCreatorInitials,
  getMonitorCreatorName,
  getMonitorHealth,
  getMonitorTarget,
  isMonitorHealthAlarming,
  monitorHealthMeta,
  monitorTypeLabel,
} from '@/entities/monitor';
import { useDateFormatter } from '@/shared/lib/date';

/** Tags shown inline before the rest collapse into "+N". */
const VISIBLE_TAGS = 2;

export type UptimeTone = 'good' | 'warn' | 'bad';

const uptimeTone = (pct: number): UptimeTone => {
  if (pct >= 99.9) return 'good';
  if (pct >= 99) return 'warn';
  return 'bad';
};

/**
 * Everything a monitor row or card renders, derived once: the compact status,
 * the collapsed tag list, the creator's display name and the dates.
 */
export const useMonitorRowView = (monitor: Monitor) => {
  const formatter = useDateFormatter();
  const health = getMonitorHealth(monitor);
  const creator = monitor.createdBy ?? null;

  return {
    health,
    healthMeta: monitorHealthMeta[health],
    isAlarming: isMonitorHealthAlarming(health),
    typeLabel: monitorTypeLabel[monitor.type],
    target: getMonitorTarget(monitor),
    regionsLabel: (monitor.regions ?? []).map((region) => region.toUpperCase()).join(', '),
    visibleTags: monitor.tags.slice(0, VISIBLE_TAGS),
    hiddenTags: monitor.tags.slice(VISIBLE_TAGS),
    creator: creator
      ? {
          name: getMonitorCreatorName(creator),
          initials: getMonitorCreatorInitials(creator),
          email: creator.email,
          avatarUrl: creator.avatarUrl ?? null,
        }
      : null,
    createdRelative: formatDistanceToNowStrict(new Date(monitor.createdAt), { addSuffix: true }),
    createdExact: formatter.dateTime(monitor.createdAt),
    uptime:
      monitor.uptime30dPct !== null
        ? { pct: monitor.uptime30dPct, tone: uptimeTone(monitor.uptime30dPct) }
        : null,
  };
};

export type MonitorRowView = ReturnType<typeof useMonitorRowView>;
