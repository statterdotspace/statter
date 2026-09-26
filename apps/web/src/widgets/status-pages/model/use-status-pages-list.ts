'use client';

import { useQuery } from '@tanstack/react-query';
import { useEffect, useState } from 'react';
import { statusPageKeys } from '@/entities/status-page';
import { statusPageApi } from '@/shared/api';
import { useDeleteStatusPage, useStatusPageCapabilities } from '@/features/status-page';
import { useDebouncedValue } from '@/shared/lib/hooks/use-debounced-value';
import { useQueryFilters } from '@/shared/lib/hooks/use-query-filters';

export const useStatusPagesList = () => {
  const { values, setValues } = useQueryFilters({ keys: ['search'] as const });
  const [search, setSearch] = useState(values.search ?? '');
  const debouncedSearch = useDebouncedValue(search);

  // Mirror the debounced term into the URL so the filter is shareable.
  useEffect(() => {
    if (debouncedSearch === (values.search ?? '')) return;
    setValues({ search: debouncedSearch || undefined });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [debouncedSearch]);
  const { capabilities, isLoading: isLoadingCapabilities } = useStatusPageCapabilities();

  const query = useQuery({
    queryKey: statusPageKeys.list({ search: debouncedSearch || undefined }),
    queryFn: () => statusPageApi.list({ perPage: 50, search: debouncedSearch || undefined }),
  });

  const remove = useDeleteStatusPage();

  const statusPages = query.data?.data ?? [];
  const total = query.data?.meta.total ?? 0;

  // Free plans get `maxPages: 0`, which is also the signal that the whole
  // feature needs an upgrade rather than just an extra page.
  const isFeatureLocked = capabilities ? capabilities.maxPages === 0 : false;
  const hasReachedLimit = capabilities ? total >= capabilities.maxPages : false;

  return {
    statusPages,
    total,
    hasFilters: Boolean(debouncedSearch),
    search,
    setSearch,
    isLoading: query.isLoading || isLoadingCapabilities,
    capabilities,
    isFeatureLocked,
    hasReachedLimit,
    createDisabledReason: isFeatureLocked
      ? 'Status pages are available from the Premium plan'
      : hasReachedLimit
        ? `Your plan allows up to ${capabilities?.maxPages} status page(s)`
        : undefined,
    remove,
  };
};
