'use client';

import { useQuery } from '@tanstack/react-query';
import { tagApi } from '@/shared/api';

export const tagKeys = {
  all: ['tags'] as const,
  list: () => [...tagKeys.all, 'list'] as const,
};

export const useTags = () =>
  useQuery({
    queryKey: tagKeys.list(),
    queryFn: () => tagApi.list(),
  });
