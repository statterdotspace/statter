'use client';

import { keepPreviousData, useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useEffect, useState } from 'react';
import { toast } from 'sonner';
import {
  maintenanceWindowDateRange,
  type MaintenanceWindowDatePreset,
  type MaintenanceWindowSortField,
  type MaintenanceWindowsFilter,
} from '@/entities/maintenance-window';
import { getErrorMessage, maintenanceWindowApi } from '@/shared/api';

const PER_PAGE = 15;

interface UseMaintenanceWindowsListOptions {
  /** Comes from the member's saved Display preferences. */
  sortBy: MaintenanceWindowSortField;
  sortOrder: 'ASC' | 'DESC';
}

export const useMaintenanceWindowsList = ({
  sortBy,
  sortOrder,
}: UseMaintenanceWindowsListOptions) => {
  const queryClient = useQueryClient();
  const [page, setPage] = useState(1);
  const [filter, setFilterState] = useState<MaintenanceWindowsFilter>('all');

  const [datePreset, setDatePresetState] = useState<MaintenanceWindowDatePreset>('any');

  const listQuery = useQuery({
    queryKey: ['maintenance-windows', filter, datePreset, sortBy, sortOrder, page],
    placeholderData: keepPreviousData,
    queryFn: () =>
      maintenanceWindowApi.list({
        filter,
        page,
        perPage: PER_PAGE,
        sortBy,
        sortOrder,
        ...maintenanceWindowDateRange(datePreset),
      }),
  });

  const meta = listQuery.data?.meta ?? null;

  // Deleting the last item on a page can leave `page` past the end.
  useEffect(() => {
    if (meta && page > meta.totalPages) setPage(meta.totalPages);
  }, [meta, page]);

  const deleteMutation = useMutation({
    mutationFn: (id: string) => maintenanceWindowApi.delete(id),
    onSuccess: async () => {
      toast.success('Maintenance window deleted');
      await queryClient.invalidateQueries({ queryKey: ['maintenance-windows'] });
    },
    onError: (error) => toast.error(getErrorMessage(error)),
  });

  return {
    page,
    perPage: PER_PAGE,
    setPage,
    meta,
    filter,
    setFilter: (value: MaintenanceWindowsFilter) => {
      setFilterState(value);
      setPage(1);
    },
    datePreset,
    setDatePreset: (value: MaintenanceWindowDatePreset) => {
      setDatePresetState(value);
      setPage(1);
    },
    windows: listQuery.data?.data ?? [],
    isLoading: listQuery.isLoading,
    onDelete: (id: string) => deleteMutation.mutate(id),
    isDeleting: deleteMutation.isPending,
  };
};
