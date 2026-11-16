import { CheckStatus, MonitorOrm, MonitorRegion, MonitorRegionStateOrm } from '@statter/database';
import type { RegionStateWrite } from '../../monitor/monitor-region-state.service';

/**
 * How a region's own streak moves when one result lands on it.
 *
 * Each location keeps its own counters, so a check that failed in Asia cannot
 * nudge the EU probe towards an incident. A region only starts voting "down"
 * after `failure_threshold` failures of its own, and only stops after
 * `recovery_threshold` successes — in between it keeps its previous vote, which
 * is the hysteresis that stops a flapping region from toggling an incident.
 */
export const applyResultToRegionState = (params: {
  previous: MonitorRegionStateOrm | null;
  status: CheckStatus;
  checkedAt: Date;
  latencyMs: number | null;
  failureThreshold: number;
  recoveryThreshold: number;
}): RegionStateWrite => {
  const { previous, status, checkedAt, latencyMs, failureThreshold, recoveryThreshold } = params;
  // Only a hard failure can declare a region down — a degraded check is the
  // latency budget's business — but any non-up result breaks the success streak.
  const isUp = status === CheckStatus.UP;
  const isHardFailure = status === CheckStatus.DOWN || status === CheckStatus.TIMEOUT;

  const previousFailures = previous?.consecutiveFailures ?? 0;
  const consecutiveFailures = isUp ? 0 : previousFailures + 1;
  const consecutiveSuccesses = isUp ? (previous?.consecutiveSuccesses ?? 0) + 1 : 0;

  // The vote itself only ever flips on a hard failure or a run of successes: a
  // degraded check breaks the success streak but never declares a region down.
  const wasDown = previous?.isDown ?? false;
  const isDown = isUp
    ? wasDown && consecutiveSuccesses < recoveryThreshold
    : wasDown || (isHardFailure && consecutiveFailures >= failureThreshold);

  // The streak's start is what an incident gets backdated to: an ongoing streak
  // keeps its original start, a new one starts here.
  const firstFailureAt = isUp
    ? null
    : previousFailures > 0
      ? (previous?.firstFailureAt ?? checkedAt)
      : checkedAt;

  return {
    lastStatus: status,
    lastCheckedAt: checkedAt,
    lastLatencyMs: latencyMs,
    consecutiveFailures,
    consecutiveSuccesses,
    isDown,
    firstFailureAt,
  };
};

export interface RegionConsensus {
  /** Regions the monitor is actually watched from. */
  regions: MonitorRegion[];
  /** Regions that are currently voting "down". */
  downRegions: MonitorRegion[];
  /** Confirmations needed, already clamped to `regions.length`. */
  required: number;
  /** True when enough regions agree the monitor is down. */
  isConfirmedDown: boolean;
  /** Earliest moment any confirming region first saw trouble. */
  downSince: Date | null;
}

/**
 * Counts the votes. Only the monitor's current regions are counted — a region
 * dropped from the monitor must not keep an incident alive — and the required
 * number is never allowed above how many regions could possibly vote.
 */
export const evaluateRegionConsensus = (params: {
  monitor: Pick<MonitorOrm, 'regions'>;
  states: MonitorRegionStateOrm[];
  required: number;
}): RegionConsensus => {
  const regions = [...new Set(params.monitor.regions ?? [])];
  const relevant = params.states.filter((state) => regions.includes(state.region));
  const down = relevant.filter((state) => state.isDown);
  const required = Math.min(Math.max(1, params.required), Math.max(1, regions.length));

  const downSince = down.reduce<Date | null>((earliest, state) => {
    const candidate = state.firstFailureAt ?? state.lastCheckedAt;
    if (!candidate) return earliest;
    return earliest === null || candidate.getTime() < earliest.getTime() ? candidate : earliest;
  }, null);

  return {
    regions,
    downRegions: down.map((state) => state.region),
    required,
    isConfirmedDown: down.length >= required,
    downSince,
  };
};
