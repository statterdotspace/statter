// SPDX-License-Identifier: LicenseRef-Statter-Proprietary
'use client';

import { Button, buttonVariants } from '@statter/ui/components/button';
import { Skeleton } from '@statter/ui/components/skeleton';
import { INTEGRATION_REQUIRED_PLAN } from '@/proprietary/entities/integration';
import { UpgradeLink, useDeploymentMode } from '@/entities/instance';
import {
  ConnectGithubAppDialog,
  ConnectGitlabAppDialog,
  DisconnectIntegrationDialog,
  IntegrationTargetDialog,
  WebhookSecretDialog,
} from '@/proprietary/features/integration';
import { useIntegrationsSettings } from '../model/use-integrations-settings';
import { IntegrationConnectionCard } from './integration-connection-card';
import { IntegrationDeliveriesSection } from './integration-deliveries-section';
import { IntegrationHowItWorks } from './integration-how-it-works';
import { IntegrationProviderGrid } from './integration-provider-grid';

interface IntegrationsSettingsProps {
  workspaceSlug: string;
}

const SectionTitle = ({ id, children }: { id: string; children: React.ReactNode }) => (
  <h2 id={id} className="text-sm font-semibold">
    {children}
  </h2>
);

const IntegrationsSettings = ({ workspaceSlug }: IntegrationsSettingsProps) => {
  const { isCloud } = useDeploymentMode();
  const settings = useIntegrationsSettings();
  const { capabilities, githubApp, gitlabApp, configureTarget, disconnect, manage } = settings;

  if (settings.isError) {
    return (
      <div className="flex items-center justify-between gap-3 rounded-xl border border-destructive/30 bg-destructive/5 p-4">
        <p className="text-sm text-destructive">Could not load your integrations.</p>
        <Button size="sm" variant="outline" onClick={settings.retry}>
          Retry
        </Button>
      </div>
    );
  }

  return (
    <div className="flex flex-col gap-6">
      <section aria-labelledby="providers" className="flex flex-col gap-3">
        <SectionTitle id="providers">Providers</SectionTitle>
        <IntegrationProviderGrid
          tiles={settings.providerTiles}
          isLoading={settings.isLoading}
          onConnect={settings.openConnect}
        />
        {!settings.isLoading && !settings.hasAccess ? (
          <p className="text-xs text-muted-foreground">
            {isCloud
              ? `Issue trackers are included from the ${INTEGRATION_REQUIRED_PLAN} plan.`
              : 'Issue trackers require an Enterprise license.'}{' '}
            <UpgradeLink
              workspaceSlug={workspaceSlug}
              className={buttonVariants({ variant: 'link', size: 'sm' })}
            >
              {isCloud ? 'View plans' : 'Enter license'}
            </UpgradeLink>
          </p>
        ) : null}
        {capabilities && !capabilities.selfHosted && settings.hasAccess ? (
          <p className="text-xs text-muted-foreground">
            Only cloud versions can be connected on this plan; self-managed instances start at
            Business.
          </p>
        ) : null}
      </section>

      {settings.isLoading ? (
        <section className="flex flex-col gap-3" aria-hidden="true">
          <Skeleton className="h-4 w-24" />
          <Skeleton className="h-40 w-full rounded-xl" />
        </section>
      ) : settings.connections.length > 0 ? (
        <section aria-labelledby="connected" className="flex flex-col gap-3">
          <SectionTitle id="connected">Connected</SectionTitle>
          <ul className="flex flex-col gap-3">
            {settings.connections.map((connection) => (
              <IntegrationConnectionCard
                key={connection.id}
                workspaceSlug={workspaceSlug}
                connection={connection}
                targets={settings.targetsByConnection.get(connection.id) ?? []}
                isTesting={manage.testingId === connection.id}
                isContinuing={settings.continuingId === connection.id}
                isCancelling={settings.cancel.cancellingId === connection.id}
                onContinue={() => settings.continueSetup(connection)}
                onCancel={() => settings.cancel.cancelSetup(connection)}
                onReconnect={() => settings.reconnect(connection)}
                onTest={() => manage.test(connection)}
                onRotateSecret={() => manage.rotateSecret(connection)}
                onDisconnect={() => disconnect.openForDisconnect(connection)}
                onAddTarget={() => configureTarget.openForCreate(connection)}
                onEditTarget={(target) => configureTarget.openForEdit(connection, target)}
                onRemoveTarget={configureTarget.remove}
              />
            ))}
          </ul>
        </section>
      ) : settings.hasAccess ? (
        <IntegrationHowItWorks />
      ) : null}

      {settings.connections.length > 0 ? (
        <IntegrationDeliveriesSection
          rows={settings.deliveryRows}
          meta={settings.deliveriesMeta}
          page={settings.deliveriesPage}
          onPageChange={settings.setDeliveriesPage}
          filter={settings.deliveryFilter}
          onFilterChange={settings.setDeliveryFilter}
          isOpen={settings.isLogOpen}
          onToggle={settings.toggleLog}
          isLoading={settings.isLoadingDeliveries}
          isError={settings.isDeliveriesError}
          onRetry={settings.retryDeliveries}
        />
      ) : null}

      <ConnectGithubAppDialog
        open={githubApp.isOpen}
        onOpenChange={(open) => (open ? githubApp.open() : githubApp.close())}
        form={githubApp.form}
        isOrganization={githubApp.isOrganization}
        onOrganizationChange={githubApp.setOrganization}
        onSubmit={() => void githubApp.submit()}
        isSubmitting={githubApp.isSubmitting}
        allowSelfHosted={capabilities?.selfHosted ?? false}
      />
      <ConnectGitlabAppDialog
        open={gitlabApp.isOpen}
        onOpenChange={(open) => (open ? gitlabApp.open() : gitlabApp.close())}
        form={gitlabApp.form}
        onSubmit={() => void gitlabApp.submit()}
        isSubmitting={gitlabApp.isSubmitting}
        allowSelfHosted={capabilities?.selfHosted ?? false}
        redirectUri={gitlabApp.redirectUri}
        isCopied={gitlabApp.isCopied}
        onCopyRedirectUri={() => void gitlabApp.copyRedirectUri()}
      />
      <WebhookSecretDialog
        secret={manage.rotatedSecret}
        onOpenChange={(open) => {
          if (!open) manage.closeRotatedSecret();
        }}
      />
      <IntegrationTargetDialog
        open={configureTarget.isOpen}
        onOpenChange={configureTarget.handleOpenChange}
        connection={configureTarget.connection}
        target={configureTarget.target}
        form={configureTarget.form}
        values={configureTarget.values}
        onSetValue={configureTarget.setValue}
        containerLabel={configureTarget.containerLabel}
        containers={configureTarget.containers}
        isLoadingContainers={configureTarget.isLoadingContainers}
        isPublicContainer={configureTarget.isPublicContainer}
        onContainerSearch={configureTarget.setContainerQuery}
        labelOptions={configureTarget.labelOptions}
        onSubmit={() => void configureTarget.submit()}
        isSubmitting={configureTarget.isSubmitting}
      />
      <DisconnectIntegrationDialog
        isOpen={disconnect.isOpen}
        connection={disconnect.connection}
        onOpenChange={disconnect.handleOpenChange}
        onConfirm={() => void disconnect.handleConfirm()}
        isSubmitting={disconnect.isSubmitting}
      />
    </div>
  );
};

export { IntegrationsSettings };
