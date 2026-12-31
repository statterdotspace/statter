'use client';

import { TableCell, TableRow } from '@statter/ui/components/table';
import { cn } from '@/shared/lib/utils';
import { maskApiKey } from '@/entities/api-key';
import type { ApiKey } from '@/entities/api-key';
import { CollapsedList, RelativeTime, StatusDot } from '@/shared/ui/list-meta';
import { useApiKeyRowView } from '../model/use-api-key-row-view';
import { ApiKeyActionsMenu } from './api-key-actions-menu';

interface ApiKeyItemProps {
  apiKey: ApiKey;
  onEdit: (apiKey: ApiKey) => void;
  onRevoke: (apiKey: ApiKey) => void;
  onDelete: (apiKey: ApiKey) => void;
}

const ApiKeyItem = ({ apiKey, onEdit, onRevoke, onDelete }: ApiKeyItemProps) => {
  const view = useApiKeyRowView(apiKey);

  return (
    <TableRow className="group/row h-10 hover:bg-muted/40 [&>td]:py-1.5">
      <TableCell className="max-w-[280px]">
        <span className="flex min-w-0 items-baseline gap-2">
          <span
            className={cn(
              'truncate font-medium',
              view.isActive ? 'text-foreground' : 'text-muted-foreground'
            )}
            title={apiKey.name}
          >
            {apiKey.name}
          </span>
          <code className="shrink-0 font-mono text-xs text-muted-foreground">
            {maskApiKey(apiKey.prefix, apiKey.last4)}
          </code>
        </span>
      </TableCell>
      <TableCell className="max-w-[240px]">
        <CollapsedList items={view.scopes} visible={2} />
      </TableCell>
      <TableCell>
        <StatusDot meta={view.status} />
      </TableCell>
      <TableCell className="text-xs text-muted-foreground">
        {view.lastUsed ? (
          <RelativeTime relative={view.lastUsed.relative} exact={view.lastUsed.exact} />
        ) : (
          'Never'
        )}
      </TableCell>
      <TableCell className="text-xs whitespace-nowrap text-muted-foreground">
        {view.lifetime}
      </TableCell>
      <TableCell className="w-10 text-right">
        <ApiKeyActionsMenu
          revealOnHover
          isActive={view.isActive}
          onEdit={() => onEdit(apiKey)}
          onRevoke={() => onRevoke(apiKey)}
          onDelete={() => onDelete(apiKey)}
        />
      </TableCell>
    </TableRow>
  );
};

export { ApiKeyItem };
