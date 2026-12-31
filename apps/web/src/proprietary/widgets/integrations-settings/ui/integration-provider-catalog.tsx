// SPDX-License-Identifier: LicenseRef-Statter-Proprietary
'use client';

import { KeyRound, Lock, Plug, Plus, Ticket } from 'lucide-react';
import { Button, buttonVariants } from '@statter/ui/components/button';
import { Skeleton } from '@statter/ui/components/skeleton';
import { Tooltip, TooltipContent, TooltipTrigger } from '@statter/ui/components/tooltip';
import { UpgradeLink } from '@/entities/instance';
import { WRITE_RESTRICTED_HINT } from '@/entities/workspace';
import {
  INTEGRATION_REQUIRED_PLAN,
  integrationProviderMeta,
} from '@/proprietary/entities/integration';
import type { IntegrationProvider } from '@/proprietary/entities/integration';
import { EditorOnly, IntegrationProviderIcon } from '@/proprietary/features/integration';
import { cn } from '@/shared/lib/utils';
import { EmptyIllustration } from '@/shared/ui/empty-illustration';
import { RelativeTime, StatusDot } from '@/shared/ui/list-meta';
import type { ProviderCard } from '../model/build-provider-cards';

type CatalogCard = ProviderCard & { lastDelivery: { relative: string; exact: string } | null };

interface IntegrationProviderCatalogProps {
  cards: CatalogCard[];
  canWrite: boolean;
  isLoading: boolean;
  onConnect: (provider: IntegrationProvider) => void;
  onOpenConnection: (connectionId: string) => void;
}

const GRID = 'grid grid-cols-1 gap-3 sm:grid-cols-2';

const CardAction = ({
  card,
  canWrite,
  onConnect,
  onOpenConnection,
}: {
  card: CatalogCard;
  canWrite: boolean;
  onConnect: () => void;
  onOpenConnection: (connectionId: string) => void;
}) => {
  const { shortName } = integrationProviderMeta[card.provider];
  const { action } = card;

  if (action.kind === 'none') {
    return card.state === 'locked' ? (
      <span className="inline-flex items-center gap-1 text-xs text-muted-foreground">
        <Lock className="size-3" aria-hidden />
        Locked
      </span>
    ) : (
      <span className="text-xs text-muted-foreground">Coming soon</span>
    );
  }

  if (action.kind === 'connect') {
    return action.disabledReason ? (
      <Tooltip>
        <TooltipTrigger render={<span tabIndex={0} className="inline-flex" />}>
          <Button size="sm" variant="secondary" disabled>
            Connect
          </Button>
        </TooltipTrigger>
        <TooltipContent side="top" className="max-w-xs">
          {action.disabledReason}
        </TooltipContent>
      </Tooltip>
    ) : (
      <EditorOnly allowed={canWrite}>
        <Button size="sm" disabled={!canWrite} onClick={onConnect}>
          Connect {shortName}
        </Button>
      </EditorOnly>
    );
  }

  return (
    <div className="flex items-center gap-1">
      {card.canConnectAnother ? (
        <Tooltip>
          <TooltipTrigger render={<span tabIndex={canWrite ? -1 : 0} className="inline-flex" />}>
            <Button
              size="icon-sm"
              variant="ghost"
              disabled={!canWrite}
              aria-label={`Connect another ${shortName} account`}
              onClick={onConnect}
            >
              <Plus className="size-4" />
            </Button>
          </TooltipTrigger>
          <TooltipContent side="top">
            {canWrite ? `Connect another ${shortName} account` : WRITE_RESTRICTED_HINT}
          </TooltipContent>
        </Tooltip>
      ) : null}
      <Button
        size="sm"
        variant={action.tone === 'fix' ? 'default' : 'outline'}
        onClick={() => onOpenConnection(action.connectionId)}
      >
        {action.label}
      </Button>
    </div>
  );
};

/** One card per tracker: what it gives you, its state and the one thing to do with it. */
const IntegrationProviderCatalog = ({
  cards,
  canWrite,
  isLoading,
  onConnect,
  onOpenConnection,
}: IntegrationProviderCatalogProps) => {
  if (isLoading) {
    return (
      <div className={GRID} aria-busy="true" aria-label="Loading trackers">
        {Array.from({ length: 4 }).map((_, index) => (
          <Skeleton key={index} className="h-40 rounded-lg" />
        ))}
      </div>
    );
  }

  return (
    <ul className={GRID}>
      {cards.map((card) => {
        const meta = integrationProviderMeta[card.provider];
        const isMuted = card.state === 'coming_soon' || card.state === 'locked';
        const disabledReason =
          card.action.kind === 'connect' ? card.action.disabledReason : undefined;

        return (
          <li
            key={card.provider}
            className={cn(
              'flex min-h-40 flex-col gap-3 rounded-lg border border-border bg-card p-4 text-card-foreground transition-colors',
              card.state === 'attention' && 'border-destructive/40',
              card.state === 'pending' && 'border-amber-500/40',
              isMuted && 'bg-muted'
            )}
          >
            <div className="flex items-start gap-3">
              <IntegrationProviderIcon
                provider={card.provider}
                className={cn(isMuted && 'opacity-60')}
              />
              <div className="min-w-0 flex-1">
                <div className="flex items-center justify-between gap-2">
                  <h3 className="truncate text-sm font-semibold">{meta.name}</h3>
                  {card.status ? (
                    <StatusDot meta={card.status} pulse={card.state === 'attention'} />
                  ) : null}
                </div>
                <p className="truncate text-xs text-muted-foreground">
                  {meta.authHint || meta.description}
                </p>
              </div>
            </div>

            <p
              className={cn(
                'line-clamp-2 text-xs text-muted-foreground',
                isMuted && 'text-muted-foreground/70'
              )}
            >
              {meta.pitch}
            </p>

            {card.state === 'connected' || card.state === 'attention' ? (
              <p className="text-xs text-muted-foreground">
                Last delivery:{' '}
                {card.lastDelivery ? (
                  <RelativeTime
                    relative={card.lastDelivery.relative}
                    exact={card.lastDelivery.exact}
                    className="text-foreground/80"
                  />
                ) : (
                  'No deliveries yet'
                )}
              </p>
            ) : null}

            <div className="mt-auto flex items-center justify-between gap-3 border-t border-border pt-3">
              <p
                className={cn(
                  'min-w-0 truncate text-xs',
                  card.state === 'attention' ? 'text-destructive' : 'text-muted-foreground'
                )}
                title={card.summary ?? disabledReason ?? undefined}
              >
                {card.summary ??
                  (disabledReason
                    ? 'Plan limit reached'
                    : card.state === 'available'
                      ? 'Not connected'
                      : null)}
              </p>
              <div className="shrink-0">
                <CardAction
                  card={card}
                  canWrite={canWrite}
                  onConnect={() => onConnect(card.provider)}
                  onOpenConnection={onOpenConnection}
                />
              </div>
            </div>
          </li>
        );
      })}
    </ul>
  );
};

/** Shown above the catalog when the plan or license has no issue trackers. */
const IntegrationLockedPanel = ({
  workspaceSlug,
  isCloud,
}: {
  workspaceSlug: string;
  isCloud: boolean;
}) => (
  <section
    aria-labelledby="integrations-locked"
    className="flex flex-col items-center gap-4 rounded-xl border border-dashed border-border bg-card px-6 py-8 text-center sm:flex-row sm:text-left"
  >
    <EmptyIllustration icon={Lock} accents={[Ticket, Plug, KeyRound]} className="w-36 shrink-0" />
    <div className="flex min-w-0 flex-col gap-2">
      <h2 id="integrations-locked" className="text-sm font-medium text-foreground">
        {isCloud
          ? `Issue trackers are part of the ${INTEGRATION_REQUIRED_PLAN} plan`
          : 'Issue trackers need an Enterprise license'}
      </h2>
      <p className="text-xs text-muted-foreground">
        File every incident into GitHub or GitLab automatically, keep the issue in sync and see who
        picked it up — without leaving Statter.
      </p>
      <div className="mt-1">
        <UpgradeLink workspaceSlug={workspaceSlug} className={buttonVariants({ size: 'sm' })}>
          {isCloud ? 'View plans' : 'Enter license'}
        </UpgradeLink>
      </div>
    </div>
  </section>
);

export { IntegrationLockedPanel, IntegrationProviderCatalog };
