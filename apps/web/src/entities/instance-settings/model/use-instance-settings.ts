'use client';

import { useQuery } from '@tanstack/react-query';
import { instanceSettingsApi } from '@/shared/api';
import { instanceSettingsKeys } from './query';

export const useInstanceSettings = () =>
  useQuery({
    queryKey: instanceSettingsKeys.detail(),
    queryFn: () => instanceSettingsApi.get(),
  });
