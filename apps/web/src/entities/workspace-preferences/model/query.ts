'use client';

import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { preferencesApi } from '@/shared/api';
import type { ListDisplayKey, ListDisplayPreferences, WorkspacePreferences } from './types';

export const workspacePreferencesKeys = {
  all: ['workspace-preferences'] as const,
};

export const useWorkspacePreferences = () =>
  useQuery({
    queryKey: workspacePreferencesKeys.all,
    queryFn: () => preferencesApi.get(),
    staleTime: 5 * 60_000,
  });

/** Persists one list's Display slice, optimistically so the UI never lags a click. */
export const useUpdateListDisplay = (key: ListDisplayKey) => {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: (display: ListDisplayPreferences) => preferencesApi.update({ [key]: display }),
    onMutate: async (display) => {
      await queryClient.cancelQueries({ queryKey: workspacePreferencesKeys.all });
      const previous = queryClient.getQueryData<WorkspacePreferences>(workspacePreferencesKeys.all);
      queryClient.setQueryData<WorkspacePreferences>(workspacePreferencesKeys.all, (old) => ({
        ...old,
        [key]: display,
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
