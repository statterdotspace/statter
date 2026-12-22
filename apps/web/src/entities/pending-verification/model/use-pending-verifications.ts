'use client';

import { useQuery } from '@tanstack/react-query';
import { instanceApi } from '@/shared/api';
import { pendingVerificationKeys } from './query';

const PENDING_VERIFICATIONS_REFETCH_MS = 10_000;

/** Codes are short-lived (5 minutes), so the list is re-read every few seconds while enabled. */
export const usePendingVerifications = (options: { enabled?: boolean } = {}) =>
  useQuery({
    queryKey: pendingVerificationKeys.list(),
    queryFn: () => instanceApi.getPendingVerifications(),
    enabled: options.enabled ?? true,
    refetchInterval: PENDING_VERIFICATIONS_REFETCH_MS,
  });
