'use client';

import { useEffect, useMemo, useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { monitorApi } from '@/shared/api';
import { useDebouncedValue } from '@/shared/lib/hooks/use-debounced-value';
import type { MonitorListQuery, MonitorRegion, MonitorStatus, MonitorType } from './types';

interface UseMonitorsOptions {
  tagId?: string;
}

const useMonitors = ({ tagId: lockedTagId }: UseMonitorsOptions = {}) => {
  const [page, setPage] = useState(1);
  const [perPage, setPerPage] = useState(10);
  const [search, setSearch] = useState('');
  const [tagId, setTagId] = useState<string | undefined>(undefined);
  const [status, setStatus] = useState<MonitorStatus | undefined>(undefined);
  const [type, setType] = useState<MonitorType | undefined>(undefined);
  const [region, setRegion] = useState<MonitorRegion | undefined>(undefined);
  const [sortBy, setSortBy] = useState<NonNullable<MonitorListQuery['sortBy']>>('createdAt');
  const [sortOrder, setSortOrder] = useState<NonNullable<MonitorListQuery['sortOrder']>>('DESC');

  const debouncedSearch = useDebouncedValue(search);
  const effectiveTagId = lockedTagId ?? tagId;

  useEffect(() => {
    setPage(1);
  }, [debouncedSearch, effectiveTagId, status, type, region, sortBy, sortOrder]);

  const listQuery = useQuery({
    queryKey: [
      'monitors',
      page,
      perPage,
      effectiveTagId ?? 'all',
      debouncedSearch,
      status ?? 'all',
      type ?? 'all',
      region ?? 'all',
      sortBy,
      sortOrder,
    ],
    queryFn: () =>
      monitorApi.list({
        page,
        perPage,
        tagId: effectiveTagId,
        search: debouncedSearch || undefined,
        status,
        type,
        region,
        sortBy,
        sortOrder,
      }),
  });

  return useMemo(
    () => ({
      page,
      perPage,
      setPage,
      setPerPage,
      search,
      setSearch,
      tagId: effectiveTagId,
      setTagId,
      status,
      setStatus,
      type,
      setType,
      region,
      setRegion,
      sortBy,
      setSortBy,
      sortOrder,
      setSortOrder,
      hasFilters: Boolean(
        debouncedSearch || (!lockedTagId && tagId) || status || type || region
      ),
      listQuery,
    }),
    [
      debouncedSearch,
      lockedTagId,
      tagId,
      page,
      perPage,
      search,
      effectiveTagId,
      status,
      type,
      region,
      sortBy,
      sortOrder,
      listQuery,
    ]
  );
};

export { useMonitors };
