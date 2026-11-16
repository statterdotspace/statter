'use client';

import { useMemo } from 'react';
import { getHeartbeatScheduleLabel } from '@/entities/monitor';
import type { HeartbeatMonitorConfig, Monitor } from '@/entities';

export interface HeartbeatStatus {
  config: HeartbeatMonitorConfig | null;
  /** ISO timestamp of the last successful ping, or null if none yet. */
  lastPingAt: string | null;
  /** ISO timestamp of the next expected ping — null for cron schedules. */
  nextExpectedAt: string | null;
  /** The deadline (next expected + grace) — null for cron schedules. */
  deadlineAt: string | null;
  scheduleLabel: string;
  gracePeriodSeconds: number;
  isCron: boolean;
  /** Whether the monitor has pinged at least once. */
  hasPinged: boolean;
  /** True when, for a period schedule, the deadline has already passed. */
  isOverdue: boolean;
}

/**
 * Derives a heartbeat monitor's live state from its config and last ping. The
 * next-expected time is only knowable client-side for period schedules; cron
 * schedules show their expression and leave the countdown to the server.
 */
export const useHeartbeatStatus = (monitor: Monitor): HeartbeatStatus => {
  return useMemo(() => {
    const config = (monitor.config ?? null) as HeartbeatMonitorConfig | null;
    const lastPingAt = monitor.lastPingAt ?? null;
    const grace = config?.gracePeriodSeconds ?? 0;
    const isCron = Boolean(config?.cronExpression);
    const base = lastPingAt ? new Date(lastPingAt) : new Date(monitor.createdAt);

    let nextExpectedAt: string | null = null;
    let deadlineAt: string | null = null;
    let isOverdue = false;

    if (config && !isCron && typeof config.expectedPeriodSeconds === 'number') {
      const next = new Date(base.getTime() + config.expectedPeriodSeconds * 1000);
      const deadline = new Date(next.getTime() + grace * 1000);
      nextExpectedAt = next.toISOString();
      deadlineAt = deadline.toISOString();
      isOverdue = Date.now() > deadline.getTime();
    }

    return {
      config,
      lastPingAt,
      nextExpectedAt,
      deadlineAt,
      scheduleLabel: getHeartbeatScheduleLabel(config),
      gracePeriodSeconds: grace,
      isCron,
      hasPinged: Boolean(lastPingAt),
      isOverdue,
    };
  }, [monitor]);
};
