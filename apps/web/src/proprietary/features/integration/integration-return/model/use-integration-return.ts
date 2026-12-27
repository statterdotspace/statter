// SPDX-License-Identifier: LicenseRef-Statter-Proprietary
'use client';

import { useEffect, useState } from 'react';
import { usePathname, useRouter, useSearchParams } from 'next/navigation';
import { useQueryClient } from '@tanstack/react-query';
import {
  integrationCallbackErrorMessage,
  integrationKeys,
  integrationProviderMeta,
} from '@/proprietary/entities/integration';
import type { IntegrationProvider } from '@/proprietary/entities/integration';

export type IntegrationReturnNotice =
  | { kind: 'connected'; provider: IntegrationProvider | null }
  | { kind: 'error'; message: string };

const readNotice = (
  connected: string | null,
  error: string | null
): IntegrationReturnNotice | null => {
  if (error) {
    return {
      kind: 'error',
      message: Object.hasOwn(integrationCallbackErrorMessage, error)
        ? integrationCallbackErrorMessage[error]!
        : integrationCallbackErrorMessage['failed']!,
    };
  }
  if (connected) {
    return {
      kind: 'connected',
      provider: Object.hasOwn(integrationProviderMeta, connected)
        ? (connected as IntegrationProvider)
        : null,
    };
  }
  return null;
};

/**
 * The tracker sends the browser back with `?connected=github` or `?error=…`.
 * The outcome is read once on arrival and kept as a banner until dismissed;
 * the query string is cleaned up right away so a reload doesn't repeat it.
 */
export const useIntegrationReturn = () => {
  const queryClient = useQueryClient();
  const router = useRouter();
  const pathname = usePathname();
  const searchParams = useSearchParams();

  const connected = searchParams.get('connected');
  const error = searchParams.get('error');
  const [notice, setNotice] = useState(() => readNotice(connected, error));

  useEffect(() => {
    if (!connected && !error) return;
    void queryClient.invalidateQueries({ queryKey: integrationKeys.all });
    router.replace(pathname);
  }, [connected, error, pathname, queryClient, router]);

  return { notice, dismiss: () => setNotice(null) };
};
