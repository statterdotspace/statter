'use client';

import { useQuery } from '@tanstack/react-query';
import { monitorApi } from '@/shared/api';
import { resolveRequiredRegionConfirmations } from '@statter/utils';
import { monitorRegionOptions } from '@/entities/monitor';
import type { MonitorRegion } from '@/entities';

export interface MonitorRegionCapabilitiesState {
  /** How many regions one monitor may be checked from on this plan. */
  maxRegions: number;
  availableRegions: MonitorRegion[];
  /** True when the plan only allows a single region — the picker locks. */
  isLocked: boolean;
  /** The workspace policy, or null while it is left at the default. */
  requiredRegionConfirmations: number | null;
  isLoading: boolean;
  /** Confirmations in force for a monitor with this many regions. */
  confirmationsFor: (regionCount: number) => number;
}

/**
 * What the workspace's plan allows when picking regions, and how many regions
 * will have to agree before an incident opens. The API owns the matrix; the
 * dashboard only renders the locked state it reports.
 */
export const useMonitorRegionCapabilities = (): MonitorRegionCapabilitiesState => {
  const { data, isLoading } = useQuery({
    queryKey: ['monitors', 'region-capabilities'],
    queryFn: () => monitorApi.regionCapabilities(),
    staleTime: 5 * 60 * 1000,
  });

  const maxRegions = data?.maxRegions ?? 1;
  const requiredRegionConfirmations = data?.requiredRegionConfirmations ?? null;

  return {
    maxRegions,
    availableRegions: data?.availableRegions ?? monitorRegionOptions,
    isLocked: maxRegions <= 1,
    requiredRegionConfirmations,
    isLoading,
    confirmationsFor: (regionCount: number) =>
      resolveRequiredRegionConfirmations(requiredRegionConfirmations, regionCount),
  };
};
