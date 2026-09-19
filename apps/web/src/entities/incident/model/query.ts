'use client';

import { useEffect, useMemo, useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { incidentApi } from '@/shared/api';
import { useDebouncedValue } from '@/shared/lib/hooks/use-debounced-value';
import type { IncidentSeverity, IncidentStatus } from './types';

/** `all` keeps the select controlled while meaning "don't filter". */
export type AcknowledgedFilter = 'all' | 'unacknowledged' | 'acknowledged';

const useIncidents = () => {
  const [page, setPage] = useState(1);
  const [perPage, setPerPage] = useState(10);
  const [search, setSearch] = useState('');
  const [status, setStatus] = useState<IncidentStatus | undefined>(undefined);
  const [severity, setSeverity] = useState<IncidentSeverity | undefined>(undefined);
  const [acknowledged, setAcknowledged] = useState<AcknowledgedFilter>('all');
  const [sortOrder, setSortOrder] = useState<'ASC' | 'DESC'>('DESC');

  const debouncedSearch = useDebouncedValue(search);

  useEffect(() => {
    setPage(1);
  }, [debouncedSearch, status, severity, acknowledged, sortOrder]);

  const acknowledgedParam = acknowledged === 'all' ? undefined : acknowledged === 'acknowledged';

  const listQuery = useQuery({
    queryKey: [
      'incidents',
      page,
      perPage,
      debouncedSearch,
      status ?? 'all',
      severity ?? 'all',
      acknowledged,
      sortOrder,
    ],
    queryFn: () =>
      incidentApi.list({
        page,
        perPage,
        search: debouncedSearch || undefined,
        status,
        severity,
        acknowledged: acknowledgedParam,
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
      status,
      setStatus,
      severity,
      setSeverity,
      acknowledged,
      setAcknowledged,
      sortOrder,
      setSortOrder,
      hasFilters: Boolean(debouncedSearch || status || severity || acknowledged !== 'all'),
      listQuery,
    }),
    [debouncedSearch, page, perPage, search, status, severity, acknowledged, sortOrder, listQuery]
  );
};

export { useIncidents };
