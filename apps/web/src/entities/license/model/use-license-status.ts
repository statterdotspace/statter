'use client';

import { useQuery } from '@tanstack/react-query';
import { licenseApi } from '@/shared/api';
import { licenseKeys } from './query';

const LICENSE_STATUS_STALE_TIME_MS = 30_000;

export const useLicenseStatus = (
  options: {
    enabled?: boolean;
    staleTime?: number;
    refetchOnWindowFocus?: boolean;
    /** Skip the global error toast — for background reads the user did not ask for. */
    silent?: boolean;
  } = {}
) =>
  useQuery({
    queryKey: licenseKeys.status(),
    queryFn: () => licenseApi.getStatus(),
    staleTime: options.staleTime ?? LICENSE_STATUS_STALE_TIME_MS,
    refetchOnWindowFocus: options.refetchOnWindowFocus,
    enabled: options.enabled ?? true,
    meta: options.silent ? { silent: true } : undefined,
  });
