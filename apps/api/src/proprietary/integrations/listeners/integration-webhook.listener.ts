// SPDX-License-Identifier: LicenseRef-Statter-Proprietary
import { Injectable, Logger } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { OnEvent } from '@nestjs/event-emitter';
import { IntegrationConnectionOrm, IntegrationTargetOrm } from '@statter/database';
import { openSecretWithKeyring, parseKeyring } from '@statter/utils';
import { IssueTrackerRegistry } from '../issue-tracker.registry';
import {
  INTEGRATION_TARGET_CREATED_EVENT,
  INTEGRATION_TARGETS_REMOVED_EVENT,
  INTEGRATION_WEBHOOK_SECRET_ROTATED_EVENT,
  IntegrationTargetCreatedEvent,
  IntegrationTargetsRemovedEvent,
  IntegrationWebhookSecretRotatedEvent,
} from '../events/integration-webhook.events';
import { describeDeliveryError } from '../lib/delivery-retry';
import { isPublicWebhookUrl } from '../lib/gitlab-oauth';
import { buildProviderContext, buildWebhookUrl } from '../lib/integration-context';
import {
  IIssueTrackerProvider,
  ProviderContext,
} from '../providers/issue-tracker-provider.interface';
import { IntegrationConnectionService } from '../services/integration-connection.service';
import { IntegrationTargetService } from '../../../notifications/services/integration-target.service';

interface HookSetup {
  provider: IIssueTrackerProvider;
  context: ProviderContext;
  url: string;
  secret: string;
}

@Injectable()
export class IntegrationWebhookListener {
  private readonly logger = new Logger(IntegrationWebhookListener.name);

  constructor(
    private readonly connectionService: IntegrationConnectionService,
    private readonly targetService: IntegrationTargetService,
    private readonly registry: IssueTrackerRegistry,
    private readonly configService: ConfigService
  ) {}

  @OnEvent(INTEGRATION_TARGET_CREATED_EVENT)
  async handleTargetCreated(event: IntegrationTargetCreatedEvent): Promise<void> {
    try {
      const setup = await this.prepare(event.connectionId, event.workspaceId);
      if (!setup?.provider.registerWebhook) return;

      const target = await this.targetService.findByIdAndConnectionIdAndWorkspaceId(
        event.targetId,
        event.connectionId,
        event.workspaceId
      );
      if (!target) return;

      await this.registerHook(setup, target);
    } catch (error) {
      this.logger.warn(
        `Could not register a webhook for target=${event.targetId}: ${describeDeliveryError(error)}`
      );
    }
  }

  @OnEvent(INTEGRATION_WEBHOOK_SECRET_ROTATED_EVENT)
  async handleSecretRotated(event: IntegrationWebhookSecretRotatedEvent): Promise<void> {
    try {
      const setup = await this.prepare(event.connectionId, event.workspaceId);
      if (!setup?.provider.registerWebhook) return;

      const targets = await this.targetService.findAllByConnectionIdAndWorkspaceId(
        event.connectionId,
        event.workspaceId
      );
      for (const target of targets) {
        await this.syncHook(setup, target);
      }
    } catch (error) {
      this.logger.warn(
        `Could not update webhooks of connection=${event.connectionId}: ${describeDeliveryError(error)}`
      );
    }
  }

  @OnEvent(INTEGRATION_TARGETS_REMOVED_EVENT)
  async handleTargetsRemoved(event: IntegrationTargetsRemovedEvent): Promise<void> {
    if (event.hooks.length === 0) return;

    try {
      const setup = await this.prepare(
        event.connectionId,
        event.workspaceId,
        false,
        event.connection
      );
      if (!setup?.provider.removeWebhook) return;

      for (const hook of event.hooks) {
        await setup.provider
          .removeWebhook(setup.context, hook.containerId, hook.hookId)
          .catch((error: unknown) =>
            this.logger.warn(
              `Could not remove webhook ${hook.hookId} of connection=${event.connectionId}: ${describeDeliveryError(error)}`
            )
          );
      }
    } catch (error) {
      this.logger.warn(
        `Could not remove webhooks of connection=${event.connectionId}: ${describeDeliveryError(error)}`
      );
    }
  }

  private async prepare(
    connectionId: string,
    workspaceId: string,
    requirePublicUrl = true,
    preloaded?: IntegrationConnectionOrm
  ): Promise<HookSetup | null> {
    const connection =
      preloaded ??
      (await this.connectionService.findWithSecretsByIdAndWorkspaceId(connectionId, workspaceId));
    const provider = connection ? this.registry.get(connection.provider) : null;
    if (!connection || !provider) return null;

    const url = buildWebhookUrl(this.configService, connection.provider, connection.id);
    if (requirePublicUrl && !isPublicWebhookUrl(url)) return null;

    const keyring = parseKeyring(this.configService.get<string>('integrations.secretsKeys'));
    return {
      provider,
      context: buildProviderContext(connection, keyring),
      url,
      secret: openSecretWithKeyring(connection.webhookSecret, keyring),
    };
  }

  private async registerHook(setup: HookSetup, target: IntegrationTargetOrm): Promise<void> {
    const hookId = await setup.provider.registerWebhook?.(
      setup.context,
      target.containerId,
      setup.url,
      setup.secret
    );
    if (hookId) {
      await this.targetService.updateById(target.id, {
        config: { ...target.config, webhookId: hookId },
      });
    }
  }

  private async syncHook(setup: HookSetup, target: IntegrationTargetOrm): Promise<void> {
    const hookId = target.config.webhookId;
    if (hookId && setup.provider.updateWebhook) {
      try {
        await setup.provider.updateWebhook(
          setup.context,
          target.containerId,
          hookId,
          setup.url,
          setup.secret
        );
        return;
      } catch (error) {
        this.logger.warn(
          `Could not update webhook ${hookId} of target=${target.id}: ${describeDeliveryError(error)}`
        );
      }
    }

    await this.registerHook(setup, target).catch((error: unknown) =>
      this.logger.warn(
        `Could not register a webhook for target=${target.id}: ${describeDeliveryError(error)}`
      )
    );
  }
}
