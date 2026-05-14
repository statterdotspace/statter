'use client';

import { useEffect, useMemo, useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { incidentApi } from '@/shared/api';
import { useDebouncedValue } from '@/shared/lib/hooks/use-debounced-value';
import type { IncidentStatus } from './types';

const useIncidents = () => {
  const [page, setPage] = useState(1);
  const [perPage, setPerPage] = useState(10);
  const [search, setSearch] = useState('');
  const [status, setStatus] = useState<IncidentStatus | undefined>(undefined);
  const [sortOrder, setSortOrder] = useState<'ASC' | 'DESC'>('DESC');

  const debouncedSearch = useDebouncedValue(search);

  useEffect(() => {
    setPage(1);
  }, [debouncedSearch, status, sortOrder]);

  const listQuery = useQuery({
    queryKey: ['incidents', page, perPage, debouncedSearch, status ?? 'all', sortOrder],
    queryFn: () =>
      incidentApi.list({
        page,
        perPage,
        search: debouncedSearch || undefined,
        status,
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
      sortOrder,
      setSortOrder,
      listQuery,
    }),
    [page, perPage, search, status, sortOrder, listQuery]
  );
};

export { useIncidents };
