// SPDX-License-Identifier: LicenseRef-Statter-Proprietary
import { EllipsisVertical, PlugZap, Trash2, Webhook } from 'lucide-react';
import { Button } from '@statter/ui/components/button';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuGroup,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from '@statter/ui/components/dropdown-menu';

import { WRITE_RESTRICTED_HINT } from '@/entities/workspace';

interface IntegrationConnectionMenuProps {
  name: string;
  canWrite: boolean;
  canRotateSecret: boolean;
  isTesting: boolean;
  onTest: () => void;
  onRotateSecret: () => void;
  onDisconnect: () => void;
}

const IntegrationConnectionMenu = ({
  name,
  canWrite,
  canRotateSecret,
  isTesting,
  onTest,
  onRotateSecret,
  onDisconnect,
}: IntegrationConnectionMenuProps) => (
  <DropdownMenu>
    <DropdownMenuTrigger
      render={
        <Button
          size="icon-sm"
          variant="ghost"
          aria-label={`Actions for ${name}`}
          className="text-muted-foreground"
        />
      }
    >
      <EllipsisVertical className="size-4" />
    </DropdownMenuTrigger>
    <DropdownMenuContent align="end" className="w-56">
      <DropdownMenuGroup>
        <DropdownMenuLabel>Connection</DropdownMenuLabel>
        <DropdownMenuItem disabled={isTesting || !canWrite} onClick={onTest}>
          <PlugZap className="size-3.5" />
          {isTesting ? 'Testing…' : 'Test connection'}
        </DropdownMenuItem>
        {canRotateSecret ? (
          <DropdownMenuItem disabled={!canWrite} onClick={onRotateSecret}>
            <Webhook className="size-3.5" />
            Rotate webhook secret
          </DropdownMenuItem>
        ) : null}
      </DropdownMenuGroup>
      <DropdownMenuSeparator />
      <DropdownMenuItem variant="destructive" disabled={!canWrite} onClick={onDisconnect}>
        <Trash2 className="size-3.5" />
        Disconnect…
      </DropdownMenuItem>
      {canWrite ? null : (
        <p className="px-2 py-1.5 text-xs text-muted-foreground">{WRITE_RESTRICTED_HINT}</p>
      )}
    </DropdownMenuContent>
  </DropdownMenu>
);

export { IntegrationConnectionMenu };
