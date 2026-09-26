'use client';

import { useEffect, useState } from 'react';
import type { Dispatch, SetStateAction } from 'react';
import type { StatusPageIncidentsListQuery } from '@/entities/status-page';
import { useDebouncedValue } from '@/shared/lib/hooks/use-debounced-value';
import { useQueryFilters } from '@/shared/lib/hooks/use-query-filters';

const FILTER_KEYS = ['search', 'status', 'impact', 'sortBy', 'sortOrder', 'page'] as const;

const DEFAULT_SORT_BY = 'startedAt';
const DEFAULT_SORT_ORDER: 'ASC' | 'DESC' = 'DESC';

export const useIncidentFilters = () => {
  const { values, setValue, setValues } = useQueryFilters({ keys: FILTER_KEYS });

  const [search, setSearch] = useState(values.search ?? '');
  const debouncedSearch = useDebouncedValue(search.trim());

  const status = values.status ?? 'all';
  const impact = values.impact ?? 'all';
  const sortBy = values.sortBy ?? DEFAULT_SORT_BY;
  const sortOrder = (values.sortOrder as 'ASC' | 'DESC' | undefined) ?? DEFAULT_SORT_ORDER;
  const page = values.page ? Math.max(1, Number(values.page)) : 1;

  const setPage: Dispatch<SetStateAction<number>> = (value) => {
    const next = typeof value === 'function' ? value(page) : value;
    setValue('page', next > 1 ? String(next) : undefined);
  };

  useEffect(() => {
    if (debouncedSearch === (values.search ?? '')) return;
    setValues({ search: debouncedSearch || undefined, page: undefined });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [debouncedSearch]);

  const query: StatusPageIncidentsListQuery = {
    page,
    perPage: 10,
    search: debouncedSearch || undefined,
    status: status === 'all' ? undefined : (status as StatusPageIncidentsListQuery['status']),
    impact: impact === 'all' ? undefined : (impact as StatusPageIncidentsListQuery['impact']),
    sortBy: sortBy as StatusPageIncidentsListQuery['sortBy'],
    sortOrder,
  };
  const hasFilters = !!debouncedSearch || status !== 'all' || impact !== 'all';

  const clearFilters = () => {
    setSearch('');
    setValues({ search: undefined, status: undefined, impact: undefined, page: undefined });
  };

  return {
    search,
    setSearch,
    status,
    setStatus: (value: string) =>
      setValues({ status: value === 'all' ? undefined : value, page: undefined }),
    impact,
    setImpact: (value: string) =>
      setValues({ impact: value === 'all' ? undefined : value, page: undefined }),
    sortBy,
    setSortBy: (value: string) =>
      setValues({ sortBy: value === DEFAULT_SORT_BY ? undefined : value }),
    sortOrder,
    setSortOrder: (value: 'ASC' | 'DESC') =>
      setValues({ sortOrder: value === DEFAULT_SORT_ORDER ? undefined : value }),
    page,
    setPage,
    hasFilters,
    query,
    clearFilters,
  };
};
