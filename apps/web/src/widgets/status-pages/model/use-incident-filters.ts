import { useState } from 'react';
import type { StatusPageIncidentsListQuery } from '@/entities/status-page';
import { useDebouncedValue } from '@/shared/lib/hooks/use-debounced-value';

export const useIncidentFilters = () => {
  const [search, setSearch] = useState('');
  const debouncedSearch = useDebouncedValue(search.trim());
  const [status, setStatus] = useState('all');
  const [impact, setImpact] = useState('all');
  const [sortBy, setSortBy] = useState('startedAt');
  const [sortOrder, setSortOrder] = useState<'ASC' | 'DESC'>('DESC');
  const [page, setPage] = useState(1);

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
    setStatus('all');
    setImpact('all');
    setPage(1);
  };
  return {
    search,
    setSearch,
    status,
    setStatus,
    impact,
    setImpact,
    sortBy,
    setSortBy,
    sortOrder,
    setSortOrder,
    page,
    setPage,
    hasFilters,
    query,
    clearFilters,
  };
};
