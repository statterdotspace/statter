'use client';

import { useQuery } from '@tanstack/react-query';
import { SSL_WARN_THRESHOLDS } from '@/entities/ssl';
import { sslApi } from '@/shared/api';

/** Every certificate in the workspace, soonest expiry first, plus the ones inside the widest warning. */
export const useSslWatchlist = () => {
  const watchlistQuery = useQuery({
    queryKey: ['ssl-watchlist'],
    queryFn: () => sslApi.watchlist(),
  });

  const snapshots = watchlistQuery.data ?? [];
  const widestThreshold = SSL_WARN_THRESHOLDS[0];
  const expiringSoon = snapshots.filter(
    (snapshot) => snapshot.daysRemaining !== null && snapshot.daysRemaining <= widestThreshold
  );

  return {
    snapshots,
    isLoading: watchlistQuery.isLoading,
    widestThreshold,
    expiringSoonCount: expiringSoon.length,
  };
};
