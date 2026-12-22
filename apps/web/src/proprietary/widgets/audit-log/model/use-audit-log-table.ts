// SPDX-License-Identifier: LicenseRef-Statter-Proprietary
'use client';

import { useEffect, useMemo, useRef, useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import {
  AUDIT_LOG_ACTIONS,
  auditLogActionLabel,
  useAuditLogs,
} from '@/proprietary/entities/audit-log';
import type {
  AuditLog,
  AuditLogFilters,
  AuditLogSort,
  AuditLogSortField,
} from '@/proprietary/entities/audit-log';
import { makeDateRangeValue, type DateRangeValue } from '@/shared/lib/date-range';
import { useDebouncedValue } from '@/shared/lib/hooks/use-debounced-value';
import { useQueryFilters } from '@/shared/lib/hooks/use-query-filters';
import { workspaceApi } from '@/shared/api';

const PER_PAGE = 20;

const DEFAULT_SORT: AuditLogSort = { sortBy: 'createdAt', sortOrder: 'DESC' };

const FILTER_KEYS = ['sortBy', 'sortOrder', 'page'] as const;

const SORT_FIELDS: readonly AuditLogSortField[] = [
  'createdAt',
  'action',
  'targetLabel',
  'userEmail',
  'ip',
];

const actionOptions: Record<string, string> = Object.fromEntries(
  Object.values(AUDIT_LOG_ACTIONS).map((action) => [action, auditLogActionLabel(action)])
);

const useAuditLogTable = (enabled: boolean) => {
  const { values, setValues } = useQueryFilters({ keys: FILTER_KEYS });
  const [search, setSearch] = useState('');
  const [action, setAction] = useState<string | undefined>(undefined);
  const [userId, setUserId] = useState<string | undefined>(undefined);
  const [range, setRange] = useState<DateRangeValue>(() => makeDateRangeValue('all'));
  const [selected, setSelected] = useState<AuditLog | null>(null);

  const debouncedSearch = useDebouncedValue(search.trim());

  const filters: AuditLogFilters = useMemo(
    () => ({
      action,
      userId,
      search: debouncedSearch || undefined,
      from: range.preset === 'all' ? undefined : range.from.toISOString(),
      to: range.preset === 'all' ? undefined : range.to.toISOString(),
    }),
    [action, userId, debouncedSearch, range]
  );

  const sort: AuditLogSort = useMemo(
    () => ({
      sortBy: SORT_FIELDS.find((field) => field === values.sortBy) ?? DEFAULT_SORT.sortBy,
      sortOrder:
        values.sortOrder === 'ASC' || values.sortOrder === 'DESC'
          ? values.sortOrder
          : DEFAULT_SORT.sortOrder,
    }),
    [values.sortBy, values.sortOrder]
  );
  const page = values.page ? Math.max(1, Number(values.page) || 1) : 1;

  const setPage = (next: number | ((prev: number) => number)) => {
    const value = typeof next === 'function' ? next(page) : next;
    setValues({ page: value > 1 ? String(value) : undefined });
  };

  const filtersKey = JSON.stringify(filters);
  const previousFiltersKey = useRef<string | null>(null);

  useEffect(() => {
    if (previousFiltersKey.current !== null && previousFiltersKey.current !== filtersKey) {
      setValues({ page: undefined });
    }
    previousFiltersKey.current = filtersKey;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [filtersKey]);

  const query = useAuditLogs(filters, sort, page, PER_PAGE, enabled);

  const applySort = (next: AuditLogSort) => {
    const isDefault =
      next.sortBy === DEFAULT_SORT.sortBy && next.sortOrder === DEFAULT_SORT.sortOrder;

    setValues({
      sortBy: isDefault ? undefined : next.sortBy,
      sortOrder: isDefault ? undefined : next.sortOrder,
      page: undefined,
    });
  };

  const toggleSort = (field: AuditLogSortField) =>
    applySort(
      sort.sortBy === field
        ? { sortBy: field, sortOrder: sort.sortOrder === 'ASC' ? 'DESC' : 'ASC' }
        : { sortBy: field, sortOrder: field === 'createdAt' ? 'DESC' : 'ASC' }
    );

  const membersQuery = useQuery({
    queryKey: ['audit-log', 'user-options'],
    queryFn: () => workspaceApi.listMembers({ perPage: 100 }),
    enabled,
    staleTime: 5 * 60 * 1000,
  });

  const userOptions = useMemo(() => {
    const members = membersQuery.data?.data ?? [];
    return Object.fromEntries(
      members
        .filter((member) => member.userId)
        .map((member) => [member.userId as string, member.email])
    );
  }, [membersQuery.data]);

  const entries = useMemo(() => query.data?.data ?? [], [query.data]);

  const resetFilters = () => {
    setSearch('');
    setAction(undefined);
    setUserId(undefined);
    setRange(makeDateRangeValue('all'));
    setValues({ sortBy: undefined, sortOrder: undefined, page: undefined });
  };

  return {
    filters,
    sort,
    toggleSort,
    search,
    setSearch,
    action,
    setAction,
    actionOptions,
    userId,
    setUserId,
    range,
    setRange,
    resetFilters,
    userOptions,
    entries,
    isLoading: query.isLoading,
    page,
    perPage: PER_PAGE,
    setPage,
    meta: query.data?.meta ?? null,
    selected,
    setSelected,
  };
};

export { useAuditLogTable };
