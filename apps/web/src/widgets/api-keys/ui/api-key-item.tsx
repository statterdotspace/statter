'use client';

import { format, formatDistanceToNow } from 'date-fns';
import { Badge } from '@statter/ui/components/badge';
import { Tooltip, TooltipContent, TooltipTrigger } from '@statter/ui/components/tooltip';
import { maskApiKey, scopeLabel } from '@/entities/api-key';
import type { ApiKey, ApiKeyStatus } from '@/entities/api-key';
import { ApiKeyActionsMenu } from './api-key-actions-menu';

interface ApiKeyItemProps {
  apiKey: ApiKey;
  onEdit: (apiKey: ApiKey) => void;
  onRevoke: (apiKey: ApiKey) => void;
  onDelete: (apiKey: ApiKey) => void;
}

const VISIBLE_SCOPES = 3;

const statusBadge: Record<
  ApiKeyStatus,
  { label: string; variant: 'secondary' | 'outline' | 'destructive' }
> = {
  active: { label: 'Active', variant: 'secondary' },
  expired: { label: 'Expired', variant: 'outline' },
  revoked: { label: 'Revoked', variant: 'destructive' },
};

const formatDate = (iso: string) => format(new Date(iso), 'd MMM yyyy');

const ApiKeyItem = ({ apiKey, onEdit, onRevoke, onDelete }: ApiKeyItemProps) => {
  const badge = statusBadge[apiKey.status];
  const hiddenScopes = apiKey.scopes.slice(VISIBLE_SCOPES);

  return (
    <li className="flex flex-col gap-3 rounded-lg border border-border bg-card px-4 py-3 sm:flex-row sm:items-center sm:justify-between">
      <div className="flex min-w-0 flex-col gap-1.5">
        <div className="flex items-center gap-2">
          <span className="truncate text-sm font-medium">{apiKey.name}</span>
          <Badge variant={badge.variant}>{badge.label}</Badge>
        </div>

        <code className="font-mono text-xs text-neutral-500">
          {maskApiKey(apiKey.prefix, apiKey.last4)}
        </code>

        <div className="flex flex-wrap items-center gap-1.5">
          {apiKey.scopes.slice(0, VISIBLE_SCOPES).map((scope) => (
            <Badge key={scope} variant="outline">
              {scopeLabel(scope)}
            </Badge>
          ))}
          {hiddenScopes.length > 0 ? (
            <Tooltip>
              <TooltipTrigger>
                <Badge variant="ghost">+{hiddenScopes.length} more</Badge>
              </TooltipTrigger>
              <TooltipContent side="top">
                <p className="text-xs">
                  {hiddenScopes.map((scope) => scopeLabel(scope)).join(', ')}
                </p>
              </TooltipContent>
            </Tooltip>
          ) : null}
        </div>
      </div>

      <div className="flex items-center gap-3">
        <div className="flex flex-col items-end text-xs text-neutral-500">
          <span>
            {apiKey.lastUsedAt
              ? `Used ${formatDistanceToNow(new Date(apiKey.lastUsedAt), { addSuffix: true })}`
              : 'Never used'}
          </span>
          <span>
            {apiKey.revokedAt
              ? `Revoked ${formatDate(apiKey.revokedAt)}`
              : apiKey.expiresAt
                ? `Expires ${formatDate(apiKey.expiresAt)}`
                : 'No expiry'}
          </span>
        </div>

        <ApiKeyActionsMenu
          isActive={apiKey.status === 'active'}
          onEdit={() => onEdit(apiKey)}
          onRevoke={() => onRevoke(apiKey)}
          onDelete={() => onDelete(apiKey)}
        />
      </div>
    </li>
  );
};

export { ApiKeyItem };
