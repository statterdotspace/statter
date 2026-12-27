// SPDX-License-Identifier: LicenseRef-Statter-Proprietary
import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import {
  IncidentExternalIssueOrm,
  IntegrationConnectionOrm,
  IntegrationDeliveryOrm,
} from '@statter/database';
import { IncidentModule } from '../../incident/incident.module';
import { NotificationsModule } from '../../notifications/notifications.module';
import { TagModule } from '../../tag/tag.module';
import { WorkspaceModule } from '../../workspace/workspace.module';
import { IntegrationController } from './controllers/integration.controller';
import { IntegrationGitlabCallbackController } from './controllers/integration-gitlab-callback.controller';
import { IntegrationAppCallbackController } from './controllers/integration-app-callback.controller';
import { IntegrationConnectController } from './controllers/integration-connect.controller';
import { IntegrationTargetController } from './controllers/integration-target.controller';
import { IncidentExternalIssueController } from './controllers/incident-external-issue.controller';
import { IntegrationWebhookController } from './controllers/integration-webhook.controller';
import { IntegrationConnectionService } from './services/integration-connection.service';
import { IncidentExternalIssueService } from './services/incident-external-issue.service';
import { IntegrationDeliveryService } from './services/integration-delivery.service';
import { IssueTrackerRegistry } from './issue-tracker.registry';
import { GithubIssueTrackerProvider } from './providers/github/github.issue-tracker-provider';
import { GithubWebhookParser } from './providers/github/github.webhook-parser';
import { GitlabIssueTrackerProvider } from './providers/gitlab/gitlab.issue-tracker-provider';
import { GitlabWebhookParser } from './providers/gitlab/gitlab.webhook-parser';
import { GitlabAuthService } from './providers/gitlab/gitlab-auth.service';
import { IntegrationWebhookListener } from './listeners/integration-webhook.listener';
import { IntegrationConnectionOauthGuard } from './guards/integration-connection-oauth.guard';
import { GithubAppService } from './providers/github/github-app.service';
import { IntegrationStateService } from './services/integration-state.service';
import { IntegrationPendingCleanupRunner } from './integration-pending-cleanup.runner';
import { IntegrationCallbackExceptionFilter } from './filters/integration-callback-exception.filter';
import { IntegrationCallbackStateGuard } from './guards/integration-callback-state.guard';
import { IntegrationConnectionPendingGuard } from './guards/integration-connection-pending.guard';
import { IntegrationPendingLimitGuard } from './guards/integration-pending-limit.guard';
import { IntegrationAppVariantGuard } from './guards/integration-app-variant.guard';
import { IntegrationWebhookSecretRotatableGuard } from './guards/integration-webhook-secret-rotatable.guard';
import { IntegrationConnectionSetUpGuard } from './guards/integration-connection-set-up.guard';
import { IntegrationDeliveryRunner } from './integration-delivery.runner';
import { IntegrationReconcileRunner } from './integration-reconcile.runner';
import { IncidentIntegrationListener } from './listeners/incident-integration.listener';
import { IntegrationPlanChangedListener } from './listeners/integration-plan-changed.listener';
import { IntegrationEditionChangedListener } from './listeners/integration-edition-changed.listener';
import { IntegrationConnectionExistsGuard } from './guards/integration-connection-exists.guard';
import { IntegrationTargetExistsGuard } from './guards/integration-target-exists.guard';
import { IntegrationDeliveryExistsGuard } from './guards/integration-delivery-exists.guard';
import { IntegrationDeliveryRetryableGuard } from './guards/integration-delivery-retryable.guard';
import { BodyIntegrationTargetExistsGuard } from './guards/body-integration-target-exists.guard';
import { IncidentExternalIssueExistsGuard } from './guards/incident-external-issue-exists.guard';
import { IncidentExternalIssueNotLinkedGuard } from './guards/incident-external-issue-not-linked.guard';
import { IntegrationProviderAvailableGuard } from './guards/integration-provider-available.guard';
import { IntegrationProviderPlanGuard } from './guards/integration-provider-plan.guard';
import { IntegrationLimitGuard } from './guards/integration-limit.guard';
import { IntegrationBaseUrlGuard } from './guards/integration-base-url.guard';
import { IntegrationTargetConfigGuard } from './guards/integration-target-config.guard';
import { IntegrationWebhookConnectionGuard } from './guards/integration-webhook-connection.guard';
import { IntegrationWebhookSignatureGuard } from './guards/integration-webhook-signature.guard';
import { IntegrationWebhookThrottleGuard } from './guards/integration-webhook-throttle.guard';
import { IntegrationContainerGuard } from './guards/integration-container.guard';

@Module({
  imports: [
    TypeOrmModule.forFeature([
      IntegrationConnectionOrm,
      IncidentExternalIssueOrm,
      IntegrationDeliveryOrm,
    ]),
    WorkspaceModule,
    IncidentModule,
    NotificationsModule,
    TagModule,
  ],
  controllers: [
    IntegrationConnectController,
    IntegrationAppCallbackController,
    IntegrationGitlabCallbackController,
    IntegrationController,
    IntegrationTargetController,
    IncidentExternalIssueController,
    IntegrationWebhookController,
  ],
  providers: [
    IntegrationConnectionService,
    IncidentExternalIssueService,
    IntegrationDeliveryService,
    IssueTrackerRegistry,
    GithubIssueTrackerProvider,
    GithubWebhookParser,
    GithubAppService,
    GitlabIssueTrackerProvider,
    GitlabWebhookParser,
    GitlabAuthService,
    IntegrationWebhookListener,
    IntegrationConnectionOauthGuard,
    IntegrationStateService,
    IntegrationPendingCleanupRunner,
    IntegrationCallbackExceptionFilter,
    IntegrationCallbackStateGuard,
    IntegrationConnectionPendingGuard,
    IntegrationPendingLimitGuard,
    IntegrationAppVariantGuard,
    IntegrationWebhookSecretRotatableGuard,
    IntegrationConnectionSetUpGuard,
    IntegrationDeliveryRunner,
    IntegrationReconcileRunner,
    IncidentIntegrationListener,
    IntegrationPlanChangedListener,
    IntegrationEditionChangedListener,
    IntegrationConnectionExistsGuard,
    IntegrationTargetExistsGuard,
    IntegrationDeliveryExistsGuard,
    IntegrationDeliveryRetryableGuard,
    BodyIntegrationTargetExistsGuard,
    IncidentExternalIssueExistsGuard,
    IncidentExternalIssueNotLinkedGuard,
    IntegrationProviderAvailableGuard,
    IntegrationProviderPlanGuard,
    IntegrationLimitGuard,
    IntegrationBaseUrlGuard,
    IntegrationTargetConfigGuard,
    IntegrationWebhookConnectionGuard,
    IntegrationWebhookSignatureGuard,
    IntegrationWebhookThrottleGuard,
    IntegrationContainerGuard,
  ],
})
export class IntegrationsModule {}
