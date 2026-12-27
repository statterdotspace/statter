import { MONITOR_REGIONS } from './regions';

/**
 * How many regions must independently confirm a failure before an incident
 * opens, when the workspace has not set a policy of its own.
 *
 * One region cannot be confirmed by anyone else, so it speaks for itself. From
 * two regions upwards a second opinion is required — which is the whole point
 * of checking from more than one place: a route going bad near one probe
 * should not page anybody.
 */
export const getDefaultRegionConfirmations = (regionCount: number): number =>
  regionCount >= 2 ? 2 : 1;

/**
 * The confirmation count actually in force for a monitor: the workspace policy
 * when it has one, otherwise the default — always clamped to the monitor's own
 * region count, because a rule asking for three confirmations from a monitor
 * watched by two regions would never open an incident at all.
 */
export const resolveRequiredRegionConfirmations = (
  configured: number | null | undefined,
  regionCount: number
): number => {
  const ceiling = Math.max(1, regionCount);
  const requested = configured ?? getDefaultRegionConfirmations(regionCount);

  if (!Number.isFinite(requested)) return getDefaultRegionConfirmations(regionCount);

  return Math.min(ceiling, Math.max(1, Math.floor(requested)));
};

/** Upper bound for the workspace policy, matching the region registry's size. */
export const MAX_REGION_CONFIRMATIONS = MONITOR_REGIONS.length;
