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

interface IntegrationConnectionMenuProps {
  canRotateSecret: boolean;
  isTesting: boolean;
  onTest: () => void;
  onRotateSecret: () => void;
  onDisconnect: () => void;
}

const IntegrationConnectionMenu = ({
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
          aria-label="Connection actions"
          className="text-muted-foreground"
        />
      }
    >
      <EllipsisVertical className="size-4" />
    </DropdownMenuTrigger>
    <DropdownMenuContent align="end" className="w-52">
      <DropdownMenuGroup>
        <DropdownMenuLabel>Connection</DropdownMenuLabel>
        <DropdownMenuItem disabled={isTesting} onClick={onTest}>
          <PlugZap className="size-3.5" />
          {isTesting ? 'Testing…' : 'Test connection'}
        </DropdownMenuItem>
        {canRotateSecret ? (
          <DropdownMenuItem onClick={onRotateSecret}>
            <Webhook className="size-3.5" />
            Rotate webhook secret
          </DropdownMenuItem>
        ) : null}
      </DropdownMenuGroup>
      <DropdownMenuSeparator />
      <DropdownMenuItem variant="destructive" onClick={onDisconnect}>
        <Trash2 className="size-3.5" />
        Disconnect
      </DropdownMenuItem>
    </DropdownMenuContent>
  </DropdownMenu>
);

export { IntegrationConnectionMenu };
