// SPDX-License-Identifier: LicenseRef-Statter-Proprietary
'use client';

import { CircleAlert, FolderGit2, Plus, Tag, Ticket } from 'lucide-react';
import { Button } from '@statter/ui/components/button';
import type { NotificationRule } from '@/entities/notification-rule';
import type { IntegrationConnection, IntegrationTarget } from '@/proprietary/entities/integration';
import { EditorOnly, IntegrationProviderIcon } from '@/proprietary/features/integration';
import { cn } from '@/shared/lib/utils';
import { EmptyIllustration } from '@/shared/ui/empty-illustration';
import { RelativeTime, StatusDot, UserBadge, type UserBadgeValue } from '@/shared/ui/list-meta';
import { useConnectionView } from '../model/use-connection-view';
import { IntegrationConnectionMenu } from './integration-connection-menu';
import { IntegrationDeliveriesSection } from './integration-deliveries-section';
import { IntegrationTargetRow } from './integration-target-row';

interface IntegrationConnectionCardProps {
  anchorId: string;
  alertingHref: string;
  connection: IntegrationConnection;
  targets: IntegrationTarget[];
  rules: NotificationRule[];
  connectedBy: UserBadgeValue | null;
  canWrite: boolean;
  togglingTargetId: string | null;
  isTesting: boolean;
  isContinuing: boolean;
  isCancelling: boolean;
  onContinue: () => void;
  onCancel: () => void;
  onReconnect: () => void;
  onTest: () => void;
  onRotateSecret: () => void;
  onDisconnect: () => void;
  onAddTarget: () => void;
  onEditTarget: (target: IntegrationTarget) => void;
  onRemoveTarget: (target: IntegrationTarget) => void;
  onToggleTarget: (target: IntegrationTarget) => void;
}

const SectionLabel = ({
  children,
  aside,
}: {
  children: React.ReactNode;
  aside?: React.ReactNode;
}) => (
  <div className="flex h-10 items-center justify-between gap-3 border-t border-border px-4">
    <h4 className="text-xs font-medium tracking-wide text-muted-foreground uppercase">
      {children}
    </h4>
    {aside}
  </div>
);

/**
 * One connection: who it is connected as and by whom, its last error with the
 * fix next to it, and the targets it files into.
 */
const IntegrationConnectionCard = ({
  anchorId,
  alertingHref,
  connection,
  targets,
  rules,
  connectedBy,
  canWrite,
  togglingTargetId,
  isTesting,
  isContinuing,
  isCancelling,
  onContinue,
  onCancel,
  onReconnect,
  onTest,
  onRotateSecret,
  onDisconnect,
  onAddTarget,
  onEditTarget,
  onRemoveTarget,
  onToggleTarget,
}: IntegrationConnectionCardProps) => {
  const view = useConnectionView(connection, targets, rules, connectedBy);

  return (
    <li
      id={anchorId}
      className={cn(
        'scroll-mt-24 overflow-hidden rounded-xl border border-border bg-card text-card-foreground',
        view.needsReauth && 'border-destructive/40',
        view.isPending && 'border-amber-500/40'
      )}
    >
      <header className="flex items-start gap-3 px-4 py-3.5">
        <IntegrationProviderIcon provider={connection.provider} />
        <div className="min-w-0 flex-1">
          <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
            <h3 className="truncate text-sm font-semibold">{connection.name}</h3>
            <StatusDot meta={view.status} pulse={view.pulse} />
          </div>
          <p className="truncate text-xs text-muted-foreground">
            {view.providerName} · {view.subtitle}
          </p>
        </div>

        <div className="flex shrink-0 items-center gap-1.5">
          {view.isPending ? (
            <>
              <EditorOnly allowed={canWrite}>
                <Button
                  size="sm"
                  variant="ghost"
                  disabled={isCancelling || !canWrite}
                  onClick={onCancel}
                >
                  {isCancelling ? 'Cancelling…' : 'Cancel setup'}
                </Button>
              </EditorOnly>
              <EditorOnly allowed={canWrite}>
                <Button size="sm" disabled={isContinuing || !canWrite} onClick={onContinue}>
                  {isContinuing ? `Opening ${view.shortName}…` : `Continue on ${view.shortName}`}
                </Button>
              </EditorOnly>
            </>
          ) : (
            <>
              {view.needsReauth ? (
                <EditorOnly allowed={canWrite}>
                  <Button size="sm" disabled={isContinuing || !canWrite} onClick={onReconnect}>
                    {isContinuing ? `Opening ${view.shortName}…` : 'Reconnect'}
                  </Button>
                </EditorOnly>
              ) : null}
              <IntegrationConnectionMenu
                name={connection.name}
                canWrite={canWrite}
                canRotateSecret={view.canRotateSecret}
                isTesting={isTesting}
                onTest={onTest}
                onRotateSecret={onRotateSecret}
                onDisconnect={onDisconnect}
              />
            </>
          )}
        </div>
      </header>

      {view.isPending ? (
        <p className="border-t border-border bg-amber-500/5 px-4 py-3 text-xs text-muted-foreground">
          {view.pendingHint}
        </p>
      ) : (
        <>
          {view.error ? (
            <div
              role="status"
              className="flex items-start gap-2.5 border-t border-destructive/20 bg-destructive/5 px-4 py-2.5 text-xs"
            >
              <CircleAlert className="mt-0.5 size-3.5 shrink-0 text-destructive" aria-hidden />
              <div className="min-w-0 flex-1">
                <p className="text-destructive">{view.error.message}</p>
                {view.error.relative && view.error.exact ? (
                  <p className="text-muted-foreground">
                    Last failure{' '}
                    <RelativeTime relative={view.error.relative} exact={view.error.exact} />
                    {view.needsReauth
                      ? ' — nothing is filed until you reconnect.'
                      : view.isSuspended
                        ? ' — nothing is filed while it is suspended.'
                        : ' — failed deliveries are retried on their own.'}
                  </p>
                ) : null}
              </div>
              {view.needsReauth || view.isSuspended ? null : (
                <EditorOnly allowed={canWrite}>
                  <Button
                    size="xs"
                    variant="outline"
                    disabled={isTesting || !canWrite}
                    onClick={onTest}
                  >
                    {isTesting ? 'Testing…' : 'Test again'}
                  </Button>
                </EditorOnly>
              )}
            </div>
          ) : null}

          <SectionLabel>Connection</SectionLabel>
          <dl className="grid gap-x-6 gap-y-2 px-4 pb-3 text-xs sm:grid-cols-2 lg:grid-cols-4">
            {view.facts.map((fact) => (
              <div key={fact.label} className="min-w-0">
                <dt className="text-muted-foreground">{fact.label}</dt>
                <dd className="truncate text-foreground/90" title={fact.value}>
                  {fact.value}
                </dd>
              </div>
            ))}
            <div className="min-w-0">
              <dt className="text-muted-foreground">Connected by</dt>
              <dd>
                <UserBadge user={view.connectedBy} emptyLabel="Unknown" />
              </dd>
            </div>
            <div className="min-w-0">
              <dt className="text-muted-foreground">Connected</dt>
              <dd className="text-foreground/90">
                <RelativeTime relative={view.connectedRelative} exact={view.connectedExact} />
              </dd>
            </div>
            <div className="min-w-0">
              <dt className="text-muted-foreground">Last delivery</dt>
              <dd className="text-foreground/90">
                {view.lastDelivery ? (
                  <RelativeTime
                    relative={view.lastDelivery.relative}
                    exact={view.lastDelivery.exact}
                  />
                ) : (
                  <span className="text-muted-foreground">No deliveries yet</span>
                )}
              </dd>
            </div>
          </dl>

          <SectionLabel
            aside={
              <EditorOnly allowed={canWrite}>
                <Button
                  size="xs"
                  variant="ghost"
                  className="gap-1"
                  disabled={!canWrite}
                  onClick={onAddTarget}
                >
                  <Plus className="size-3.5" />
                  Add target
                </Button>
              </EditorOnly>
            }
          >
            Targets{view.targets.length ? ` · ${view.targets.length}` : ''}
          </SectionLabel>

          {view.targets.length === 0 ? (
            <div className="flex flex-col items-center gap-3 border-t border-dashed border-border px-4 py-6 text-center sm:flex-row sm:text-left">
              <EmptyIllustration
                icon={FolderGit2}
                accents={[Ticket, Tag, Plus]}
                className="w-28 shrink-0"
              />
              <div className="flex min-w-0 flex-col gap-2">
                <p className="text-sm font-medium text-foreground">No targets yet</p>
                <p className="text-xs text-muted-foreground">
                  A target is the {connection.provider === 'gitlab' ? 'project' : 'repository'}{' '}
                  issues go to. Add one, and Statter can offer to route SEV-1 and SEV-2 incidents
                  there right away.
                </p>
                <div>
                  <EditorOnly allowed={canWrite}>
                    <Button size="sm" disabled={!canWrite} onClick={onAddTarget}>
                      <Plus />
                      Add a target
                    </Button>
                  </EditorOnly>
                </div>
              </div>
            </div>
          ) : (
            <ul className="divide-y divide-border border-t border-border">
              {view.targets.map(({ target, view: row }) => (
                <IntegrationTargetRow
                  key={target.id}
                  target={target}
                  view={row}
                  alertingHref={alertingHref}
                  canWrite={canWrite}
                  isToggling={togglingTargetId === target.id}
                  onEdit={() => onEditTarget(target)}
                  onToggle={() => onToggleTarget(target)}
                  onRemove={() => onRemoveTarget(target)}
                />
              ))}
            </ul>
          )}

          <IntegrationDeliveriesSection
            connection={connection}
            targets={targets}
            canWrite={canWrite}
          />
        </>
      )}
    </li>
  );
};

export { IntegrationConnectionCard };
