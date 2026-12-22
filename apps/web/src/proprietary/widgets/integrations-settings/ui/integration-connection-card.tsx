// SPDX-License-Identifier: LicenseRef-Statter-Proprietary
import Link from 'next/link';
import { Plus } from 'lucide-react';
import { Button } from '@statter/ui/components/button';
import { integrationProviderMeta } from '@/proprietary/entities/integration';
import type { IntegrationConnection, IntegrationTarget } from '@/proprietary/entities/integration';
import { IntegrationConnectionMenu } from './integration-connection-menu';
import { IntegrationProviderIcon } from '@/proprietary/features/integration';
import { IntegrationStatusBadge } from './integration-status-badge';
import { IntegrationTargetRow } from './integration-target-row';

interface IntegrationConnectionCardProps {
  workspaceSlug: string;
  connection: IntegrationConnection;
  targets: IntegrationTarget[];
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
}

const VARIANT_LABEL: Record<IntegrationConnection['authVariant'], string> = {
  github_app: 'GitHub App',
  oauth_app: 'OAuth app',
};

const describeConnection = (connection: IntegrationConnection): string => {
  if (connection.status === 'pending_setup') {
    return connection.authVariant === 'oauth_app'
      ? 'Not authorized in GitLab yet. Unfinished setups are removed after an hour.'
      : 'The GitHub App is not created and installed yet. Unfinished setups are removed after an hour.';
  }

  return [connection.externalAccountName, VARIANT_LABEL[connection.authVariant], connection.baseUrl]
    .filter(Boolean)
    .join(' · ');
};

const IntegrationConnectionCard = ({
  workspaceSlug,
  connection,
  targets,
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
}: IntegrationConnectionCardProps) => {
  const isPending = connection.status === 'pending_setup';
  const { name: providerName } = integrationProviderMeta[connection.provider];

  return (
    <li className="rounded-xl border bg-card p-4 text-card-foreground">
      <div className="flex items-start gap-3">
        <IntegrationProviderIcon provider={connection.provider} />
        <div className="min-w-0 flex-1 space-y-0.5">
          <div className="flex flex-wrap items-center gap-2">
            <h3 className="truncate text-sm font-semibold">{connection.name}</h3>
            <IntegrationStatusBadge status={connection.status} />
          </div>
          <p className="text-xs text-muted-foreground">
            {providerName} · {describeConnection(connection)}
          </p>
          {connection.lastError && !isPending ? (
            <p className="text-xs text-destructive">{connection.lastError}</p>
          ) : null}
        </div>

        <div className="flex shrink-0 items-center gap-1.5">
          {isPending ? (
            <>
              <Button size="sm" disabled={isContinuing} onClick={onContinue}>
                {isContinuing ? `Opening ${providerName}…` : 'Continue'}
              </Button>
              <Button size="sm" variant="outline" disabled={isCancelling} onClick={onCancel}>
                Cancel
              </Button>
            </>
          ) : (
            <>
              {connection.status === 'needs_reauth' ? (
                <Button size="sm" variant="secondary" onClick={onReconnect}>
                  Reconnect
                </Button>
              ) : null}
              <IntegrationConnectionMenu
                canRotateSecret={connection.authVariant === 'oauth_app'}
                isTesting={isTesting}
                onTest={onTest}
                onRotateSecret={onRotateSecret}
                onDisconnect={onDisconnect}
              />
            </>
          )}
        </div>
      </div>

      {isPending ? null : (
        <div className="mt-3 border-t pt-3">
          <div className="flex items-center justify-between">
            <span className="text-xs font-medium tracking-wide text-muted-foreground uppercase">
              Targets
            </span>
            <Button size="sm" variant="ghost" className="gap-1.5" onClick={onAddTarget}>
              <Plus className="size-3.5" />
              Add target
            </Button>
          </div>

          {targets.length === 0 ? (
            <p className="py-2 text-sm text-muted-foreground">
              No targets yet. Add the repository or project issues should go to — then create a
              routing rule for it under{' '}
              <Link href={`/${workspaceSlug}/alerting`} className="underline underline-offset-2">
                Alerting → Rules
              </Link>
              ; a target without a rule only files issues by hand.
            </p>
          ) : (
            <ul className="divide-y">
              {targets.map((target) => (
                <IntegrationTargetRow
                  key={target.id}
                  target={target}
                  onEdit={() => onEditTarget(target)}
                  onRemove={() => onRemoveTarget(target)}
                />
              ))}
            </ul>
          )}
        </div>
      )}
    </li>
  );
};

export { IntegrationConnectionCard };
