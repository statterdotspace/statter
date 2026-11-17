'use client';

import { format, formatDistanceToNow } from 'date-fns';
import { Tooltip, TooltipContent, TooltipTrigger } from '@statter/ui/components/tooltip';
import { cn } from '@/shared/lib/utils';
import { maskApiKey, scopeLabel } from '@/entities/api-key';
import type { ApiKey, ApiKeyStatus } from '@/entities/api-key';
import { ApiKeyActionsMenu } from './api-key-actions-menu';

interface ApiKeyItemProps {
  apiKey: ApiKey;
  onEdit: (apiKey: ApiKey) => void;
  onRevoke: (apiKey: ApiKey) => void;
  onDelete: (apiKey: ApiKey) => void;
}

const VISIBLE_SCOPES = 2;

/** Active is the resting state, so only the states worth noticing are labelled. */
const statusNote: Record<ApiKeyStatus, { label: string; className: string } | null> = {
  active: null,
  expired: { label: 'Expired', className: 'text-neutral-500' },
  revoked: { label: 'Revoked', className: 'text-destructive' },
};

const formatDate = (iso: string) => format(new Date(iso), 'd MMM yyyy');

const ApiKeyItem = ({ apiKey, onEdit, onRevoke, onDelete }: ApiKeyItemProps) => {
  const note = statusNote[apiKey.status];
  const visibleScopes = apiKey.scopes.slice(0, VISIBLE_SCOPES);
  const hiddenScopes = apiKey.scopes.slice(VISIBLE_SCOPES);

  const lastUsed = apiKey.lastUsedAt
    ? `Used ${formatDistanceToNow(new Date(apiKey.lastUsedAt), { addSuffix: true })}`
    : 'Never used';

  const lifetime = apiKey.revokedAt
    ? `revoked ${formatDate(apiKey.revokedAt)}`
    : apiKey.expiresAt
      ? `expires ${formatDate(apiKey.expiresAt)}`
      : 'no expiry';

  return (
    <li
      className={cn(
        'flex items-center justify-between gap-4 px-4 py-3 transition-colors hover:bg-muted/40',
        apiKey.status !== 'active' && 'opacity-70'
      )}
    >
      <div className="flex min-w-0 flex-col gap-1">
        <div className="flex items-baseline gap-2">
          <span className="truncate text-sm font-medium">{apiKey.name}</span>
          <code className="shrink-0 font-mono text-xs text-neutral-400">
            {maskApiKey(apiKey.prefix, apiKey.last4)}
          </code>
          {note ? (
            <span className={cn('shrink-0 text-xs font-medium', note.className)}>{note.label}</span>
          ) : null}
        </div>

        <p className="truncate text-xs text-neutral-500">
          {visibleScopes.map((scope) => scopeLabel(scope)).join(' · ')}
          {hiddenScopes.length > 0 ? (
            <>
              {' · '}
              <Tooltip>
                <TooltipTrigger
                  render={<span className="cursor-default underline decoration-dotted" />}
                >
                  +{hiddenScopes.length} more
                </TooltipTrigger>
                <TooltipContent side="top">
                  {hiddenScopes.map((scope) => scopeLabel(scope)).join(', ')}
                </TooltipContent>
              </Tooltip>
            </>
          ) : null}
        </p>
      </div>

      <div className="flex shrink-0 items-center gap-3">
        <p className="hidden text-xs text-neutral-500 sm:block">
          {lastUsed} · {lifetime}
        </p>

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
