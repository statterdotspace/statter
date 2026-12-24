'use client';

import { useQueryClient } from '@tanstack/react-query';
import { INSTANCE_CONFIG_QUERY_KEY } from '@/entities/instance';
import { instanceSettingsKeys } from './query';
import type { InstanceSettings } from './types';

/** After a save: show the fresh settings at once, then refetch them and the public config. */
export const useSyncInstanceSettings = () => {
  const queryClient = useQueryClient();

  return async (settings: InstanceSettings) => {
    queryClient.setQueryData(instanceSettingsKeys.detail(), settings);
    await Promise.all([
      queryClient.invalidateQueries({ queryKey: instanceSettingsKeys.all }),
      queryClient.invalidateQueries({ queryKey: INSTANCE_CONFIG_QUERY_KEY }),
    ]);
  };
};
