'use client';

import { formatDistanceToNowStrict } from 'date-fns';
import { scopeLabel } from '@/entities/api-key';
import type { ApiKey, ApiKeyStatus } from '@/entities/api-key';
import { useDateFormatter } from '@/shared/lib/date';
import type { StatusDotMeta } from '@/shared/ui/list-meta';

const STATUS_META: Record<ApiKeyStatus, StatusDotMeta> = {
  active: {
    label: 'Active',
    dotClass: 'bg-emerald-500',
    textClass: 'text-emerald-700 dark:text-emerald-400',
  },
  expired: {
    label: 'Expired',
    dotClass: 'bg-muted-foreground/50',
    textClass: 'text-muted-foreground',
  },
  revoked: {
    label: 'Revoked',
    dotClass: 'bg-destructive',
    textClass: 'text-destructive',
  },
};

/** Everything one API key row renders, derived once so the table only lays it out. */
const useApiKeyRowView = (apiKey: ApiKey) => {
  const formatter = useDateFormatter();

  return {
    status: STATUS_META[apiKey.status],
    isActive: apiKey.status === 'active',
    scopes: apiKey.scopes.map((scope) => scopeLabel(scope)),
    lastUsed: apiKey.lastUsedAt
      ? {
          relative: formatDistanceToNowStrict(new Date(apiKey.lastUsedAt), { addSuffix: true }),
          exact: formatter.dateTime(apiKey.lastUsedAt),
        }
      : null,
    lifetime: apiKey.revokedAt
      ? `Revoked ${formatter.date(apiKey.revokedAt)}`
      : apiKey.expiresAt
        ? formatter.date(apiKey.expiresAt)
        : 'No expiry',
  };
};

export { useApiKeyRowView };
