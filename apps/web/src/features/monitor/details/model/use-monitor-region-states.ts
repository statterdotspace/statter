'use client';

import { useMemo } from 'react';
import { useQuery } from '@tanstack/react-query';
import { formatDistanceToNow } from 'date-fns';
import { monitorApi } from '@/shared/api';
import { monitorRegionLabelWithFlag, type MonitorRegion, type MonitorRegionState } from '@/entities';

/** How a region reads at a glance: healthy, wobbling, voting down, or silent. */
export type RegionTone = 'up' | 'down' | 'degraded' | 'unknown';

export interface MonitorRegionChip {
  region: MonitorRegion;
  /** What the chip shows — "🇸🇪 Stockholm", … */
  label: string;
  tone: RegionTone;
  /** "127ms · 2 minutes ago", or why there is nothing to show yet. */
  detail: string;
  /** Set while the region has a failing streak, whether or not it votes down. */
  failureNote: string | null;
}

export interface MonitorRegionStatesView {
  states: MonitorRegionState[];
  /** One compact chip per region, ready to render. */
  chips: MonitorRegionChip[];
  /** How many regions must agree before an incident opens. */
  requiredConfirmations: number;
  /** How many regions currently vote "down". */
  downCount: number;
  /** True once enough regions agree — i.e. an incident is warranted. */
  isConfirmedDown: boolean;
  /** "Checked from 2 regions" — the section's own title. */
  headline: string;
  /** Reads as "1 of 2 regions report a failure — 2 needed to open an incident". */
  summary: string;
  isLoading: boolean;
}

const toneFor = (state: MonitorRegionState): RegionTone => {
  if (state.isDown) return 'down';
  if (!state.lastStatus) return 'unknown';
  return state.lastStatus === 'up' ? 'up' : 'degraded';
};

const detailFor = (state: MonitorRegionState): string => {
  const checkedAt = state.lastCheckedAt ? new Date(state.lastCheckedAt) : null;
  const when =
    checkedAt && !Number.isNaN(checkedAt.getTime())
      ? formatDistanceToNow(checkedAt, { addSuffix: true })
      : 'never checked';

  return state.lastLatencyMs !== null ? `${state.lastLatencyMs}ms · ${when}` : when;
};

const describe = (params: {
  total: number;
  downCount: number;
  required: number;
  isConfirmedDown: boolean;
}): string => {
  const { total, downCount, required, isConfirmedDown } = params;
  const regionWord = total === 1 ? 'region' : 'regions';

  if (downCount === 0) {
    const allUp =
      total === 1
        ? 'The only region reports this monitor up.'
        : `All ${total} regions report this monitor up.`;
    // With a single region there is nothing to confirm — saying so is just noise.
    return total === 1
      ? allUp
      : `${allUp} An incident opens once ${required} of them confirm a failure.`;
  }

  if (isConfirmedDown) {
    return `${downCount} of ${total} ${regionWord} confirm the failure — that is enough to open an incident.`;
  }

  return `${downCount} of ${total} ${regionWord} report a failure — ${required} confirmations are needed to open an incident.`;
};

/**
 * Per-region view of one monitor: which locations see it up, which are voting
 * down, and how many votes an incident needs. The API owns the rule; this only
 * phrases it and shapes each region into a chip.
 */
export const useMonitorRegionStates = (monitorId: string): MonitorRegionStatesView => {
  const { data, isLoading } = useQuery({
    queryKey: ['monitor-regions', monitorId],
    queryFn: () => monitorApi.regionStates(monitorId),
    enabled: Boolean(monitorId),
  });

  const states = useMemo(() => data?.states ?? [], [data]);
  const requiredConfirmations = data?.requiredConfirmations ?? 1;
  const downCount = data?.downCount ?? 0;
  const isConfirmedDown = downCount > 0 && downCount >= requiredConfirmations;

  const chips = useMemo<MonitorRegionChip[]>(
    () =>
      states.map((state) => ({
        region: state.region,
        label: monitorRegionLabelWithFlag(state.region),
        tone: toneFor(state),
        detail: detailFor(state),
        failureNote:
          state.consecutiveFailures > 0
            ? `${state.consecutiveFailures} fail${state.consecutiveFailures === 1 ? '' : 's'} in a row`
            : null,
      })),
    [states]
  );

  return {
    states,
    chips,
    requiredConfirmations,
    downCount,
    isConfirmedDown,
    headline: `Checked from ${states.length} ${states.length === 1 ? 'region' : 'regions'}`,
    summary: describe({
      total: states.length,
      downCount,
      required: requiredConfirmations,
      isConfirmedDown,
    }),
    isLoading,
  };
};
