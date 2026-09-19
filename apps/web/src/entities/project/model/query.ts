'use client';

import { useEffect, useMemo, useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { projectApi } from '@/shared/api';
import { useDebouncedValue } from '@/shared/lib/hooks/use-debounced-value';
import type { ProjectListQuery } from './types';

const useProjects = () => {
  const [page, setPage] = useState(1);
  const [perPage, setPerPage] = useState(10);
  const [search, setSearch] = useState('');
  const [sortBy, setSortBy] = useState<NonNullable<ProjectListQuery['sortBy']>>('createdAt');
  const [sortOrder, setSortOrder] = useState<NonNullable<ProjectListQuery['sortOrder']>>('DESC');

  const debouncedSearch = useDebouncedValue(search);

  useEffect(() => {
    setPage(1);
  }, [debouncedSearch, sortBy, sortOrder]);

  const listQuery = useQuery({
    queryKey: ['projects', page, perPage, debouncedSearch, sortBy, sortOrder],
    queryFn: () =>
      projectApi.list({
        page,
        perPage,
        search: debouncedSearch || undefined,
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
      sortBy,
      setSortBy,
      sortOrder,
      setSortOrder,
      hasFilters: Boolean(debouncedSearch),
      listQuery,
    }),
    [debouncedSearch, page, perPage, search, sortBy, sortOrder, listQuery]
  );
};

export { useProjects };
