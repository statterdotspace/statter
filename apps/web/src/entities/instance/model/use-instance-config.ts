'use client';

import { useQuery } from '@tanstack/react-query';
import { CLOUD_INSTANCE_CONFIG, instanceApi } from '@/shared/api';
import { INSTANCE_CONFIG_QUERY_KEY } from './query';

const INSTANCE_CONFIG_STALE_TIME_MS = 5 * 60_000;

/**
 * The instance's dynamic settings (registration, mail, uploads, OAuth, features). The deployment
 * mode is not here: it is static, see `useDeploymentMode()`. Sign-in and sign-up seed this query
 * on the server; elsewhere it loads on first use. Until it loads (or if it cannot) the
 * hosted-product defaults apply.
 */
const useInstanceConfig = ({ enabled = true }: { enabled?: boolean } = {}) => {
  const query = useQuery({
    queryKey: INSTANCE_CONFIG_QUERY_KEY,
    queryFn: () => instanceApi.getConfig(),
    staleTime: INSTANCE_CONFIG_STALE_TIME_MS,
    enabled,
  });

  const config = query.data ?? CLOUD_INSTANCE_CONFIG;

  return {
    config,
    /** Sign-up is reachable: open to everyone, or the instance is waiting for its first admin. */
    canRegister: config.registrationOpen || config.needsBootstrap,
    needsBootstrap: config.needsBootstrap,
    mailConfigured: config.mailConfigured,
    uploadsEnabled: config.uploadsEnabled,
    /** The API sends it on self-hosted only; cloud keeps the build-time variable. */
    statusPageBaseUrl: config.statusPageBaseUrl ?? process.env.NEXT_PUBLIC_STATUS_URL,
  };
};

export { useInstanceConfig };
