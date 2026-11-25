'use client';

import { useQuery } from '@tanstack/react-query';
import { statusPageKeys } from '@/entities/status-page';
import { statusPageApi } from '@/shared/api';

const PER_PAGE = 50;

export const usePublishTargets = () => {
  const query = useQuery({
    queryKey: statusPageKeys.list(),
    queryFn: () => statusPageApi.list({ perPage: PER_PAGE }),
  });

  return {
    statusPages: query.data?.data ?? [],
    isLoading: query.isLoading,
  };
};
