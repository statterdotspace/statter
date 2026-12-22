'use client';

import { useQuery } from '@tanstack/react-query';
import { CLOUD_INSTANCE_CONFIG, instanceApi } from '@/shared/api';
import { INSTANCE_CONFIG_QUERY_KEY } from './query';

const INSTANCE_CONFIG_STALE_TIME_MS = 5 * 60_000;

/**
 * The server layout seeds this query, so `config` is normally ready on first render.
 * Until it loads (or if it cannot) the hosted-product defaults apply.
 */
const useInstanceConfig = () => {
  const query = useQuery({
    queryKey: INSTANCE_CONFIG_QUERY_KEY,
    queryFn: () => instanceApi.getConfig(),
    staleTime: INSTANCE_CONFIG_STALE_TIME_MS,
  });

  const config = query.data ?? CLOUD_INSTANCE_CONFIG;

  return {
    config,
    isCloud: config.deploymentMode === 'cloud',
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
