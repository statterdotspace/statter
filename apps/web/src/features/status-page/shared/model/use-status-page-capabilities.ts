'use client';

import { useQuery } from '@tanstack/react-query';
import type { StatusPageCapabilities } from '@/entities/billing';
import { statusPageKeys } from '@/entities/status-page';
import { statusPageApi } from '@/shared/api';

/**
 * The current workspace's status page entitlements. Comes from the API rather
 * than a copy of the plan matrix, so the dashboard and the server can never
 * disagree about what is unlocked.
 */
export const useStatusPageCapabilities = () => {
  const query = useQuery({
    queryKey: statusPageKeys.capabilities(),
    queryFn: () => statusPageApi.capabilities(),
    staleTime: 5 * 60 * 1000,
  });

  return {
    capabilities: query.data ?? null,
    isLoading: query.isLoading,
  };
};

/** Copy for the lock hint shown next to a control the plan does not include. */
export const upgradeHint = (
  capabilities: StatusPageCapabilities | null,
  key: keyof StatusPageCapabilities
): string | null => {
  if (!capabilities) return null;
  if (capabilities[key]) return null;

  const businessFeatures: Array<keyof StatusPageCapabilities> = [
    'customDomain',
    'passwordProtection',
    'ipRestriction',
    'embeds',
    'slackSubscribers',
    'telegramSubscribers',
  ];

  const enterpriseFeatures: Array<keyof StatusPageCapabilities> = [
    'customLogo',
    'customColors',
    'customCss',
    'hideBranding',
  ];

  if (enterpriseFeatures.includes(key)) return 'Enterprise';
  if (businessFeatures.includes(key)) return 'Business';
  return 'Premium';
};
