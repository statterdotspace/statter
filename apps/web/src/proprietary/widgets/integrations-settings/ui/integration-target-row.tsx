// SPDX-License-Identifier: LicenseRef-Statter-Proprietary
'use client';

import Link from 'next/link';
import {
  EllipsisVertical,
  Filter,
  FolderGit2,
  Pencil,
  Power,
  PowerOff,
  Trash2,
  Webhook,
} from 'lucide-react';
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
import { Tooltip, TooltipContent, TooltipTrigger } from '@statter/ui/components/tooltip';
import { WRITE_RESTRICTED_HINT } from '@/entities/workspace';
import type { IntegrationTarget } from '@/proprietary/entities/integration';
import { cn } from '@/shared/lib/utils';
import { CollapsedList, StatusDot } from '@/shared/ui/list-meta';
import type { TargetRowView } from '../model/describe-target-row';

interface IntegrationTargetRowProps {
  target: IntegrationTarget;
  view: TargetRowView;
  alertingHref: string;
  canWrite: boolean;
  isToggling: boolean;
  onEdit: () => void;
  onToggle: () => void;
  onRemove: () => void;
}

const MANUAL_WEBHOOK_HINT =
  'Statter could not register a webhook on this project. State is still synced every 10 minutes; to get updates instantly, add the connection webhook URL and secret in the project settings (rotate the secret to try registering again).';

/** One target, one line high: where, which incidents reach it, its labels and state. */
const IntegrationTargetRow = ({
  target,
  view,
  alertingHref,
  canWrite,
  isToggling,
  onEdit,
  onToggle,
  onRemove,
}: IntegrationTargetRowProps) => {
  const { container } = view;

  return (
    <li className="flex h-14 items-center gap-3 px-4">
      <span
        className={cn(
          'flex size-8 shrink-0 items-center justify-center rounded-md bg-muted text-muted-foreground',
          !target.enabled && 'opacity-60'
        )}
        aria-hidden
      >
        <FolderGit2 className="size-4" />
      </span>

      <div className="min-w-0 flex-1">
        <p className="flex min-w-0 items-center gap-1.5 text-sm">
          <span className="truncate font-medium text-foreground">{target.name}</span>
          {target.name !== container ? (
            <span className="truncate text-xs text-muted-foreground">{container}</span>
          ) : null}
          {view.needsManualWebhook ? (
            <Tooltip>
              <TooltipTrigger
                render={
                  <span
                    tabIndex={0}
                    aria-label="Webhook needs manual setup"
                    className="inline-flex shrink-0 text-amber-600 dark:text-amber-400"
                  />
                }
              >
                <Webhook className="size-3.5" />
              </TooltipTrigger>
              <TooltipContent side="top" className="max-w-xs">
                {MANUAL_WEBHOOK_HINT}
              </TooltipContent>
            </Tooltip>
          ) : null}
        </p>
        <p className="flex min-w-0 items-center gap-1 text-xs text-muted-foreground">
          {view.isRouted ? <Filter className="size-3 shrink-0" aria-hidden /> : null}
          <span className="truncate" title={view.ruleNames.join(', ') || undefined}>
            {view.routing}
          </span>
        </p>
      </div>

      <CollapsedList items={view.labels} className="hidden w-48 justify-end md:flex" />

      <StatusDot meta={view.status} className="hidden w-24 sm:inline-flex" />

      <DropdownMenu>
        <DropdownMenuTrigger
          render={
            <Button
              size="icon-sm"
              variant="ghost"
              aria-label={`Actions for ${target.name}`}
              className="text-muted-foreground"
            />
          }
        >
          <EllipsisVertical className="size-4" />
        </DropdownMenuTrigger>
        <DropdownMenuContent align="end" className="w-52">
          <DropdownMenuGroup>
            <DropdownMenuLabel>Target</DropdownMenuLabel>
            <DropdownMenuItem disabled={!canWrite} onClick={onEdit}>
              <Pencil className="size-3.5" />
              Edit target
            </DropdownMenuItem>
            <DropdownMenuItem disabled={!canWrite || isToggling} onClick={onToggle}>
              {target.enabled ? <PowerOff className="size-3.5" /> : <Power className="size-3.5" />}
              {isToggling ? 'Saving…' : target.enabled ? 'Disable' : 'Enable'}
            </DropdownMenuItem>
            <DropdownMenuItem render={<Link href={alertingHref} />}>
              <Filter className="size-3.5" />
              Routing rules
            </DropdownMenuItem>
          </DropdownMenuGroup>
          <DropdownMenuSeparator />
          <DropdownMenuItem variant="destructive" disabled={!canWrite} onClick={onRemove}>
            <Trash2 className="size-3.5" />
            Remove target
          </DropdownMenuItem>
          {canWrite ? null : (
            <p className="px-2 py-1.5 text-xs text-muted-foreground">{WRITE_RESTRICTED_HINT}</p>
          )}
        </DropdownMenuContent>
      </DropdownMenu>
    </li>
  );
};

export { IntegrationTargetRow };
