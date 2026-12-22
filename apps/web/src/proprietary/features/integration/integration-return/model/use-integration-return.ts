// SPDX-License-Identifier: LicenseRef-Statter-Proprietary
'use client';

import { useEffect } from 'react';
import { usePathname, useRouter, useSearchParams } from 'next/navigation';
import { useQueryClient } from '@tanstack/react-query';
import { toast } from 'sonner';
import {
  integrationCallbackErrorMessage,
  integrationKeys,
  integrationProviderMeta,
} from '@/proprietary/entities/integration';
import type { IntegrationProvider } from '@/proprietary/entities/integration';

export const useIntegrationReturn = () => {
  const queryClient = useQueryClient();
  const router = useRouter();
  const pathname = usePathname();
  const searchParams = useSearchParams();

  const connected = searchParams.get('connected');
  const error = searchParams.get('error');

  useEffect(() => {
    if (!connected && !error) return;

    if (connected) {
      const name = Object.hasOwn(integrationProviderMeta, connected)
        ? integrationProviderMeta[connected as IntegrationProvider].name
        : 'Issue tracker';
      toast.success(`${name} connected`);
    }
    if (error) {
      toast.error(
        Object.hasOwn(integrationCallbackErrorMessage, error)
          ? integrationCallbackErrorMessage[error]
          : integrationCallbackErrorMessage['failed']
      );
    }

    void queryClient.invalidateQueries({ queryKey: integrationKeys.all });
    router.replace(pathname);
  }, [connected, error, pathname, queryClient, router]);
};
