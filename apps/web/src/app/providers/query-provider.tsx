'use client';

import { useMemo } from 'react';
import { MutationCache, QueryCache, QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { AxiosError } from 'axios';
import { Toaster } from '@statter/ui/components/sonner';
import { getErrorMessage } from '@/shared/api';
import { toast } from 'sonner';

interface Props {
  children: React.ReactNode;
}

const QueryProvider = ({ children }: Props) => {
  const queryClient = useMemo(() => {
    return new QueryClient({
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
  }, []);

  return (
    <QueryClientProvider client={queryClient}>
      {children}
      <Toaster />
    </QueryClientProvider>
  );
};

export { QueryProvider };
