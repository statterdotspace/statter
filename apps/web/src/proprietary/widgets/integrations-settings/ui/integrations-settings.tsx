// SPDX-License-Identifier: LicenseRef-Statter-Proprietary
'use client';

import { Plug, Plus, Ticket } from 'lucide-react';
import { Button } from '@statter/ui/components/button';
import { Skeleton } from '@statter/ui/components/skeleton';
import { useDeploymentMode } from '@/entities/instance';
import {
  ConnectGithubAppDialog,
  ConnectGitlabAppDialog,
  DisconnectIntegrationDialog,
  IntegrationTargetDialog,
  RemoveIntegrationTargetDialog,
  WebhookSecretDialog,
} from '@/proprietary/features/integration';
import { EmptyIllustration } from '@/shared/ui/empty-illustration';
import { connectionAnchor, useIntegrationsSettings } from '../model/use-integrations-settings';
import { IntegrationConnectionCard } from './integration-connection-card';
import { IntegrationLockedPanel, IntegrationProviderCatalog } from './integration-provider-catalog';
import { IntegrationReturnBanner } from './integration-return-banner';
import { IntegrationSetupGuide } from './integration-setup-guide';

const SectionHeading = ({
  id,
  title,
  description,
}: {
  id: string;
  title: string;
  description: string;
}) => (
  <div>
    <h2 id={id} className="text-sm font-semibold text-foreground">
      {title}
    </h2>
    <p className="text-xs text-muted-foreground">{description}</p>
  </div>
);

/**
 * The integrations page: how issue trackers work and how far the workspace
 * got, the trackers you can connect, and your connections with their targets
 * and the log of what each one sent.
 */
const IntegrationsSettings = () => {
  const { isCloud } = useDeploymentMode();
  const settings = useIntegrationsSettings();
  const { capabilities, githubApp, gitlabApp, configureTarget, disconnect, manage } = settings;
  const alertingHref = `/${settings.workspaceSlug}/alerting`;
  const openConnection = (connectionId: string) =>
    settings.runStepAction({ kind: 'open_connection', connectionId });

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
    <div className="flex flex-col gap-8">
      {settings.returnNotice ? (
        <IntegrationReturnBanner
          notice={settings.returnNotice}
          justConnected={settings.justConnected}
          canWrite={settings.canWrite}
          onAddTarget={settings.addTargetToJustConnected}
          onDismiss={settings.dismissReturnNotice}
        />
      ) : null}

      {settings.isLoading ? (
        <Skeleton className="h-16 w-full rounded-xl" />
      ) : settings.hasAccess ? (
        <IntegrationSetupGuide
          steps={settings.steps}
          nextStepId={settings.nextStep?.id ?? null}
          isComplete={settings.isSetUp}
          canWrite={settings.canWrite}
          open={settings.isGuideOpen}
          onToggle={settings.toggleGuide}
          onAction={settings.runStepAction}
        />
      ) : (
        <IntegrationLockedPanel workspaceSlug={settings.workspaceSlug} isCloud={isCloud} />
      )}

      <section
        id={settings.catalogAnchor}
        aria-labelledby="integration-trackers"
        className="flex scroll-mt-24 flex-col gap-3"
      >
        <SectionHeading
          id="integration-trackers"
          title="Trackers"
          description={
            capabilities && settings.hasAccess && !capabilities.selfHosted
              ? 'Only the cloud versions (github.com, gitlab.com) can be connected on this plan; self-managed instances start at Business.'
              : 'Each tracker is connected through an app you own; Statter only asks for what it needs to file issues.'
          }
        />
        <IntegrationProviderCatalog
          cards={settings.providerCards}
          canWrite={settings.canWrite}
          isLoading={settings.isLoading}
          onConnect={settings.openConnect}
          onOpenConnection={openConnection}
        />
      </section>

      {settings.isLoading ? (
        <section className="flex flex-col gap-3" aria-hidden="true">
          <Skeleton className="h-4 w-32" />
          <Skeleton className="h-48 w-full rounded-xl" />
        </section>
      ) : settings.hasAccess || settings.connections.length > 0 ? (
        <section aria-labelledby="integration-connections" className="flex flex-col gap-3">
          <SectionHeading
            id="integration-connections"
            title="Your connections"
            description="Who each tracker is connected as, and the repositories or projects it files into."
          />
          {settings.connections.length > 0 ? (
            <ul className="flex flex-col gap-4">
              {settings.connections.map((connection) => (
                <IntegrationConnectionCard
                  key={connection.id}
                  anchorId={connectionAnchor(connection.id)}
                  alertingHref={alertingHref}
                  connection={connection}
                  targets={settings.targetsByConnection.get(connection.id) ?? []}
                  rules={settings.rules}
                  connectedBy={settings.connectedBy(connection)}
                  canWrite={settings.canWrite}
                  togglingTargetId={configureTarget.togglingId}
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
                  onRemoveTarget={configureTarget.requestRemove}
                  onToggleTarget={configureTarget.toggleEnabled}
                />
              ))}
            </ul>
          ) : (
            <div className="flex flex-col items-center gap-3 rounded-xl border border-dashed border-border bg-card px-6 py-8 text-center">
              <EmptyIllustration icon={Plug} accents={[Ticket, Plus, Plug]} />
              <p className="text-sm font-medium text-foreground">No tracker connected yet</p>
              <p className="max-w-sm text-xs text-muted-foreground">
                Pick GitHub or GitLab above. Setup takes a couple of minutes and happens on the
                tracker’s own pages.
              </p>
            </div>
          )}
        </section>
      ) : null}

      <ConnectGithubAppDialog
        open={githubApp.isOpen}
        onOpenChange={(open) => (open ? githubApp.open() : githubApp.close())}
        form={githubApp.form}
        isOrganization={githubApp.isOrganization}
        onOrganizationChange={githubApp.setOrganization}
        preview={githubApp.preview}
        onSubmit={() => void githubApp.submit()}
        isSubmitting={githubApp.isSubmitting}
        allowSelfHosted={capabilities?.selfHosted ?? false}
      />
      <ConnectGitlabAppDialog
        open={gitlabApp.isOpen}
        onOpenChange={(open) => (open ? gitlabApp.open() : gitlabApp.close())}
        form={gitlabApp.form}
        preview={gitlabApp.preview}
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
        isLoadingLabels={configureTarget.isLoadingLabels}
        preview={configureTarget.preview}
        onSubmit={() => void configureTarget.submit()}
        isSubmitting={configureTarget.isSubmitting}
      />
      <RemoveIntegrationTargetDialog
        target={configureTarget.pendingRemoval}
        ruleCount={configureTarget.pendingRemovalRuleCount}
        onOpenChange={configureTarget.handleRemoveOpenChange}
        onConfirm={configureTarget.confirmRemove}
        isPending={configureTarget.isRemoving}
      />
      <DisconnectIntegrationDialog
        isOpen={disconnect.isOpen}
        connection={disconnect.connection}
        targetCount={settings.disconnectTargetCount}
        ruleCount={settings.disconnectRuleCount}
        onOpenChange={disconnect.handleOpenChange}
        onConfirm={() => void disconnect.handleConfirm()}
        isSubmitting={disconnect.isSubmitting}
      />
    </div>
  );
};

export { IntegrationsSettings };
