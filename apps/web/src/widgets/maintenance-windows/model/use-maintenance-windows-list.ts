'use client';

import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useState } from 'react';
import { toast } from 'sonner';
import type { MaintenanceWindowsFilter } from '@/entities/maintenance-window';
import { getErrorMessage, maintenanceWindowApi, monitorApi } from '@/shared/api';

export const useMaintenanceWindowsList = () => {
  const queryClient = useQueryClient();
  const [filter, setFilter] = useState<MaintenanceWindowsFilter>('all');

  const listQuery = useQuery({
    queryKey: ['maintenance-windows', filter],
    queryFn: () => maintenanceWindowApi.list({ filter, perPage: 100 }),
  });

  const monitorsQuery = useQuery({
    queryKey: ['monitors', 'for-maintenance-list'],
    queryFn: () => monitorApi.list({ page: 1, perPage: 100 }),
  });

  const deleteMutation = useMutation({
    mutationFn: (id: string) => maintenanceWindowApi.delete(id),
    onSuccess: async () => {
      toast.success('Maintenance window deleted');
      await queryClient.invalidateQueries({ queryKey: ['maintenance-windows'] });
    },
    onError: (error) => toast.error(getErrorMessage(error)),
  });

  return {
    filter,
    setFilter,
    windows: listQuery.data?.data ?? [],
    isLoading: listQuery.isLoading,
    monitorsById: new Map((monitorsQuery.data?.data ?? []).map((m) => [m.id, m])),
    onDelete: (id: string) => deleteMutation.mutate(id),
    isDeleting: deleteMutation.isPending,
  };
};
