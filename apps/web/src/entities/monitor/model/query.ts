'use client';

import { useEffect, useMemo, useState } from 'react';
import type { Dispatch, SetStateAction } from 'react';
import { useQuery } from '@tanstack/react-query';
import { monitorApi } from '@/shared/api';
import { useDebouncedValue } from '@/shared/lib/hooks/use-debounced-value';
import { useQueryFilters } from '@/shared/lib/hooks/use-query-filters';
import type { MonitorListQuery, MonitorRegion, MonitorStatus, MonitorType } from './types';

interface UseMonitorsOptions {
  /** When set, the tag filter is pinned to this id and hidden from the URL. */
  tagId?: string;
  /**
   * When set, ordering is controlled by the caller (e.g. persisted Display
   * preferences) instead of the URL. The URL sort params are then ignored.
   */
  sortBy?: NonNullable<MonitorListQuery['sortBy']>;
  sortOrder?: NonNullable<MonitorListQuery['sortOrder']>;
}

const FILTER_KEYS = [
  'search',
  'tag',
  'status',
  'type',
  'region',
  'sortBy',
  'sortOrder',
  'page',
] as const;

const DEFAULT_SORT_BY: NonNullable<MonitorListQuery['sortBy']> = 'createdAt';
const DEFAULT_SORT_ORDER: NonNullable<MonitorListQuery['sortOrder']> = 'DESC';
const PER_PAGE = 10;

const useMonitors = ({
  tagId: lockedTagId,
  sortBy: controlledSortBy,
  sortOrder: controlledSortOrder,
}: UseMonitorsOptions = {}) => {
  const { values, setValue, setValues } = useQueryFilters({ keys: FILTER_KEYS });

  // Search stays local so the input feels instant; its debounced value is
  // mirrored into the URL, which is what actually drives the query.
  const [search, setSearch] = useState(values.search ?? '');
  const debouncedSearch = useDebouncedValue(search);

  const urlTagId = values.tag;
  const status = values.status as MonitorStatus | undefined;
  const type = values.type as MonitorType | undefined;
  const region = values.region as MonitorRegion | undefined;
  const sortBy = controlledSortBy ?? (values.sortBy as MonitorListQuery['sortBy']) ?? DEFAULT_SORT_BY;
  const sortOrder =
    controlledSortOrder ?? (values.sortOrder as MonitorListQuery['sortOrder']) ?? DEFAULT_SORT_ORDER;
  const page = values.page ? Math.max(1, Number(values.page)) : 1;
  const effectiveTagId = lockedTagId ?? urlTagId;

  // Push the debounced term into the URL and jump back to the first page when
  // it changes. Guard on the current URL value to stay loop-free.
  useEffect(() => {
    if (debouncedSearch === (values.search ?? '')) return;
    setValues({ search: debouncedSearch || undefined, page: undefined });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [debouncedSearch]);

  const setPage: Dispatch<SetStateAction<number>> = (value) => {
    const next = typeof value === 'function' ? value(page) : value;
    setValue('page', next > 1 ? String(next) : undefined);
  };

  const listQuery = useQuery({
    queryKey: [
      'monitors',
      page,
      PER_PAGE,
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
        perPage: PER_PAGE,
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
      perPage: PER_PAGE,
      setPage,
      search,
      setSearch,
      tagId: effectiveTagId,
      setTagId: (value?: string) => setValues({ tag: value, page: undefined }),
      status,
      setStatus: (value?: MonitorStatus) => setValues({ status: value, page: undefined }),
      type,
      setType: (value?: MonitorType) => setValues({ type: value, page: undefined }),
      region,
      setRegion: (value?: MonitorRegion) => setValues({ region: value, page: undefined }),
      sortBy,
      setSortBy: (value: NonNullable<MonitorListQuery['sortBy']>) =>
        setValues({ sortBy: value === DEFAULT_SORT_BY ? undefined : value, page: undefined }),
      sortOrder,
      setSortOrder: (value: NonNullable<MonitorListQuery['sortOrder']>) =>
        setValues({ sortOrder: value === DEFAULT_SORT_ORDER ? undefined : value, page: undefined }),
      hasFilters: Boolean(
        debouncedSearch || (!lockedTagId && urlTagId) || status || type || region
      ),
      listQuery,
    }),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [
      debouncedSearch,
      lockedTagId,
      urlTagId,
      page,
      search,
      effectiveTagId,
      status,
      type,
      region,
      sortBy,
      sortOrder,
      listQuery,
      setValue,
      setValues,
    ]
  );
};

export { useMonitors };
