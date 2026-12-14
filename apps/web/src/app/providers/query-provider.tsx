'use client';

import { useMemo } from 'react';
import { MutationCache, QueryCache, QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { AxiosError } from 'axios';
import { Toaster } from '@statter/ui/components/sonner';
import { getErrorMessage } from '@/shared/api';
import { toast } from 'sonner';
import { INSTANCE_CONFIG_QUERY_KEY, type InstanceConfig } from '@/entities/instance';

interface Props {
  children: React.ReactNode;
  /** Resolved on the server so the first render already knows the deployment mode. */
  instanceConfig: InstanceConfig;
}

const QueryProvider = ({ children, instanceConfig }: Props) => {
  const queryClient = useMemo(() => {
    const client = new QueryClient({
      queryCache: new QueryCache({
        onError: (error, query) => {
          if (query.meta?.silent) return;
          toast.error(getErrorMessage(error));
        },
      }),
      mutationCache: new MutationCache({
        onError: (error) => toast.error(getErrorMessage(error)),
      }),
      defaultOptions: {
        queries: {
          retry: (failureCount, error) => {
            const cause = error as AxiosError;
            if (cause.response?.status === 401) {
              return false;
            }
            return failureCount < 1;
          },
          refetchOnWindowFocus: false,
        },
        mutations: {
          retry: 0,
        },
      },
    });

    client.setQueryData(INSTANCE_CONFIG_QUERY_KEY, instanceConfig);

    return client;
    // eslint-disable-next-line react-hooks/exhaustive-deps -- seed once; later changes come from refetches
  }, []);

  return (
    <QueryClientProvider client={queryClient}>
      {children}
      <Toaster />
    </QueryClientProvider>
  );
};

export { QueryProvider };
