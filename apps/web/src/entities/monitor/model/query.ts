'use client';

import { useEffect, useMemo, useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { monitorApi } from '@/shared/api';
import { useDebouncedValue } from '@/shared/lib/hooks/use-debounced-value';
import type { MonitorListQuery, MonitorRegion, MonitorStatus, MonitorType } from './types';

interface UseMonitorsOptions {
  projectId?: string;
}

const useMonitors = ({ projectId: lockedProjectId }: UseMonitorsOptions = {}) => {
  const [page, setPage] = useState(1);
  const [perPage, setPerPage] = useState(10);
  const [search, setSearch] = useState('');
  const [projectId, setProjectId] = useState<string | undefined>(undefined);
  const [status, setStatus] = useState<MonitorStatus | undefined>(undefined);
  const [type, setType] = useState<MonitorType | undefined>(undefined);
  const [region, setRegion] = useState<MonitorRegion | undefined>(undefined);
  const [sortBy, setSortBy] = useState<NonNullable<MonitorListQuery['sortBy']>>('createdAt');
  const [sortOrder, setSortOrder] = useState<NonNullable<MonitorListQuery['sortOrder']>>('DESC');

  const debouncedSearch = useDebouncedValue(search);
  const effectiveProjectId = lockedProjectId ?? projectId;

  useEffect(() => {
    setPage(1);
  }, [debouncedSearch, effectiveProjectId, status, type, region, sortBy, sortOrder]);

  const listQuery = useQuery({
    queryKey: [
      'monitors',
      page,
      perPage,
      effectiveProjectId ?? 'all',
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
        projectId: effectiveProjectId,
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
      projectId: effectiveProjectId,
      setProjectId,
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
        debouncedSearch || (!lockedProjectId && projectId) || status || type || region
      ),
      listQuery,
    }),
    [
      debouncedSearch,
      lockedProjectId,
      projectId,
      page,
      perPage,
      search,
      effectiveProjectId,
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
