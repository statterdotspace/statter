'use client';

import { useQuery } from '@tanstack/react-query';
import { apiKeyApi } from '@/shared/api';

export const apiKeyKeys = {
  all: ['api-keys'] as const,
  list: () => [...apiKeyKeys.all, 'list'] as const,
  capabilities: () => [...apiKeyKeys.all, 'capabilities'] as const,
};

export const useApiKeys = () =>
  useQuery({
    queryKey: apiKeyKeys.list(),
    queryFn: () => apiKeyApi.list(),
  });

/**
 * The workspace's API key entitlements. Read from the API rather than a local
 * copy of the plan matrix, so the page and the server agree on what is locked.
 */
export const useApiKeyCapabilities = () =>
  useQuery({
    queryKey: apiKeyKeys.capabilities(),
    queryFn: () => apiKeyApi.capabilities(),
    staleTime: 5 * 60 * 1000,
  });
