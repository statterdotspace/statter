'use client';

import { useEffect, useMemo, useState } from 'react';
import type { Dispatch, SetStateAction } from 'react';
import { useQuery } from '@tanstack/react-query';
import { incidentApi } from '@/shared/api';
import { useDebouncedValue } from '@/shared/lib/hooks/use-debounced-value';
import { useQueryFilters } from '@/shared/lib/hooks/use-query-filters';
import type { IncidentSeverity, IncidentStatus } from './types';

/** `all` keeps the select controlled while meaning "don't filter". */
export type AcknowledgedFilter = 'all' | 'unacknowledged' | 'acknowledged';

const FILTER_KEYS = ['search', 'status', 'severity', 'acknowledged', 'sortOrder', 'page'] as const;

const DEFAULT_SORT_ORDER: 'ASC' | 'DESC' = 'DESC';
const PER_PAGE = 10;

const useIncidents = () => {
  const { values, setValue, setValues } = useQueryFilters({ keys: FILTER_KEYS });

  const [search, setSearch] = useState(values.search ?? '');
  const debouncedSearch = useDebouncedValue(search);

  const status = values.status as IncidentStatus | undefined;
  const severity = values.severity as IncidentSeverity | undefined;
  const acknowledged = (values.acknowledged as AcknowledgedFilter | undefined) ?? 'all';
  const sortOrder = (values.sortOrder as 'ASC' | 'DESC' | undefined) ?? DEFAULT_SORT_ORDER;
  const page = values.page ? Math.max(1, Number(values.page)) : 1;

  useEffect(() => {
    if (debouncedSearch === (values.search ?? '')) return;
    setValues({ search: debouncedSearch || undefined, page: undefined });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [debouncedSearch]);

  const setPage: Dispatch<SetStateAction<number>> = (value) => {
    const next = typeof value === 'function' ? value(page) : value;
    setValue('page', next > 1 ? String(next) : undefined);
  };

  const acknowledgedParam = acknowledged === 'all' ? undefined : acknowledged === 'acknowledged';

  const listQuery = useQuery({
    queryKey: [
      'incidents',
      page,
      PER_PAGE,
      debouncedSearch,
      status ?? 'all',
      severity ?? 'all',
      acknowledged,
      sortOrder,
    ],
    queryFn: () =>
      incidentApi.list({
        page,
        perPage: PER_PAGE,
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
      perPage: PER_PAGE,
      setPage,
      search,
      setSearch,
      status,
      setStatus: (value?: IncidentStatus) => setValues({ status: value, page: undefined }),
      severity,
      setSeverity: (value?: IncidentSeverity) => setValues({ severity: value, page: undefined }),
      acknowledged,
      setAcknowledged: (value: AcknowledgedFilter) =>
        setValues({ acknowledged: value === 'all' ? undefined : value, page: undefined }),
      sortOrder,
      setSortOrder: (value: 'ASC' | 'DESC') =>
        setValues({ sortOrder: value === DEFAULT_SORT_ORDER ? undefined : value, page: undefined }),
      hasFilters: Boolean(debouncedSearch || status || severity || acknowledged !== 'all'),
      listQuery,
    }),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [
      debouncedSearch,
      page,
      search,
      status,
      severity,
      acknowledged,
      sortOrder,
      listQuery,
      setValue,
      setValues,
    ]
  );
};

export { useIncidents };
