'use client';

import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { preferencesApi } from '@/shared/api';
import type { ListDisplayPreferences, WorkspacePreferences } from './types';

export const workspacePreferencesKeys = {
  all: ['workspace-preferences'] as const,
};

export const useWorkspacePreferences = () =>
  useQuery({
    queryKey: workspacePreferencesKeys.all,
    queryFn: () => preferencesApi.get(),
    staleTime: 5 * 60_000,
  });

/** Persists the monitors Display slice, optimistically so the UI never lags a click. */
export const useUpdateMonitorsDisplay = () => {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: (monitorsDisplay: ListDisplayPreferences) =>
      preferencesApi.update({ monitorsDisplay }),
    onMutate: async (monitorsDisplay) => {
      await queryClient.cancelQueries({ queryKey: workspacePreferencesKeys.all });
      const previous = queryClient.getQueryData<WorkspacePreferences>(workspacePreferencesKeys.all);
      queryClient.setQueryData<WorkspacePreferences>(workspacePreferencesKeys.all, (old) => ({
        ...old,
        monitorsDisplay,
      }));
      return { previous };
    },
    onError: (_error, _variables, context) => {
      if (context?.previous !== undefined) {
        queryClient.setQueryData(workspacePreferencesKeys.all, context.previous);
      }
    },
    onSettled: () => {
      queryClient.invalidateQueries({ queryKey: workspacePreferencesKeys.all });
    },
  });
};
