// SPDX-License-Identifier: LicenseRef-Statter-Proprietary
import {
  Body,
  ConflictException,
  Controller,
  Delete,
  Get,
  HttpCode,
  Logger,
  NotFoundException,
  Param,
  ParseUUIDPipe,
  Patch,
  Post,
  Query,
  Req,
  UseGuards,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { EventEmitter2 } from '@nestjs/event-emitter';
import { ApiOkResponse, ApiOperation, ApiParam, ApiTags } from '@nestjs/swagger';
import {
  IntegrationConnectionOrm,
  IntegrationConnectionStatus,
  IntegrationDeliveryOrm,
  UserOrm,
  WorkspaceOrm,
} from '@statter/database';
import { LicenseFeature, parseKeyring, toDto, toPaginatedDto } from '@statter/utils';
import type { Request } from 'express';
import { Auth } from '../../../auth/decorators/auth.decorator';
import { CurrentUser } from '../../../auth/decorators/current-user.decorator';
import { RequiresFeature } from '../../../core/decorators/requires-feature.decorator';
import { FeatureGuard } from '../../../core/guards/feature.guard';
import { AuditLogAction } from '../../../core/audit/audit-log-actions.constant';
import { AUDIT_RECORD_EVENT } from '../../../core/audit/audit-record.event';
import { buildAuditEvent } from '../../../core/audit/build-audit-event';
import { getIntegrationCapabilities } from '../../../billing/helpers/get-integration-capabilities';
import { ApiPaginatedResponse } from '../../../core/swagger/api-paginated-response.decorator';
import { SuccessResponseDto } from '../../../core/swagger/success-response.dto';
import { ApiWorkspaceScoped } from '../../../core/swagger/swagger.decorators';
import { SWAGGER_TAGS } from '../../../core/swagger/swagger.tags';
import { NotificationRuleService } from '../../../notifications/services/notification-rule.service';
import { CurrentWorkspace } from '../../../workspace/decorators/current-workspace.decorator';
import { WorkspaceExistsGuard } from '../../../workspace/guards/workspace-exists.guard';
import { WorkspaceHeaderGuard } from '../../../workspace/guards/workspace-header.guard';
import { WorkspaceMemberGuard } from '../../../workspace/guards/workspace-member.guard';
import { WorkspaceWriteGuard } from '../../../workspace/guards/workspace-write.guard';
import { getWorkspacePlan } from '../../../workspace/helpers/workspace-entitlement';
import { CurrentIntegrationConnection } from '../decorators/current-integration-connection.decorator';
import { CurrentIntegrationDelivery } from '../decorators/current-integration-delivery.decorator';
import { IntegrationDeliveryExistsGuard } from '../guards/integration-delivery-exists.guard';
import { IntegrationDeliveryRetryableGuard } from '../guards/integration-delivery-retryable.guard';
import { ListDeliveriesQueryDto } from '../dto/request/list-deliveries-query.dto';
import { UpdateIntegrationDto } from '../dto/request/update-integration.dto';
import { IntegrationCapabilitiesResponseDto } from '../dto/response/integration-capabilities-response.dto';
import { IntegrationConnectionResponseDto } from '../dto/response/integration-connection-response.dto';
import { IntegrationDeliveryResponseDto } from '../dto/response/integration-delivery-response.dto';
import { IntegrationTargetResponseDto } from '../dto/response/integration-target-response.dto';
import { IntegrationTestResponseDto } from '../dto/response/integration-test-response.dto';
import { WebhookSecretResponseDto } from '../dto/response/webhook-secret-response.dto';
import { IntegrationWebhookSecretRotatableGuard } from '../guards/integration-webhook-secret-rotatable.guard';
import { IntegrationConnectionOauthGuard } from '../guards/integration-connection-oauth.guard';
import { OauthAuthorizationResponseDto } from '../dto/response/oauth-authorization-response.dto';
import { buildGitlabAuthorizeUrl, createPkce } from '../lib/gitlab-oauth';
import { IntegrationStateService } from '../services/integration-state.service';
import {
  INTEGRATION_TARGETS_REMOVED_EVENT,
  INTEGRATION_WEBHOOK_SECRET_ROTATED_EVENT,
} from '../events/integration-webhook.events';
import { IntegrationConnectionExistsGuard } from '../guards/integration-connection-exists.guard';
import { IssueTrackerRegistry } from '../issue-tracker.registry';
import { describeDeliveryError } from '../lib/delivery-retry';
import { describeProviderFailure } from '../lib/provider-errors';
import { buildApiUrl, buildProviderContext, buildWebhookUrl } from '../lib/integration-context';
import { generateWebhookSecret, openCredentials } from '../lib/integration-secrets';
import { GithubAppService } from '../providers/github/github-app.service';
import { IntegrationConnectionService } from '../services/integration-connection.service';
import { IntegrationDeliveryService } from '../services/integration-delivery.service';
import { IntegrationTargetService } from '../../../notifications/services/integration-target.service';
import { sealSecretWithKeyring } from '@statter/utils';

@ApiTags(SWAGGER_TAGS.INTEGRATIONS)
@ApiWorkspaceScoped()
@Controller('integrations')
@UseGuards(WorkspaceHeaderGuard, WorkspaceExistsGuard, WorkspaceMemberGuard)
@Auth()
export class IntegrationController {
  private readonly logger = new Logger(IntegrationController.name);

  constructor(
    private readonly connectionService: IntegrationConnectionService,
    private readonly targetService: IntegrationTargetService,
    private readonly deliveryService: IntegrationDeliveryService,
    private readonly notificationRuleService: NotificationRuleService,
    private readonly registry: IssueTrackerRegistry,
    private readonly configService: ConfigService,
    private readonly eventEmitter: EventEmitter2,
    private readonly stateService: IntegrationStateService,
    private readonly githubApp: GithubAppService
  ) {}

  @Get()
  @ApiOperation({
    summary: 'List issue tracker connections',
    description: 'Never includes credentials or webhook secrets.',
  })
  @ApiOkResponse({ type: IntegrationConnectionResponseDto, isArray: true })
  async list(@CurrentWorkspace() workspace: WorkspaceOrm) {
    const connections = await this.connectionService.findAllByWorkspaceId(workspace.id);
    const lastDelivered = await this.deliveryService.findLastDeliveredAtByWorkspaceId(
      workspace.id,
      connections.map((connection) => connection.id)
    );
    return connections.map((connection) =>
      this.toResponse(connection, lastDelivered.get(connection.id) ?? null)
    );
  }

  @Get('capabilities')
  @ApiOperation({
    summary: 'Issue tracker capabilities',
    description:
      'How many connections the plan allows, whether self-managed instances are allowed, and which trackers can be connected.',
  })
  @ApiOkResponse({ type: IntegrationCapabilitiesResponseDto })
  async getCapabilities(@CurrentWorkspace() workspace: WorkspaceOrm) {
    const capabilities = getIntegrationCapabilities(getWorkspacePlan(workspace));
    const used = await this.connectionService.countByWorkspaceId(workspace.id);

    return toDto(IntegrationCapabilitiesResponseDto, {
      ...capabilities,
      used,
      availableProviders: this.registry.getAvailableProviders(),
      gitlabRedirectUri: buildApiUrl(this.configService, 'integrations/connect/gitlab/callback'),
    });
  }

  @Get('deliveries')
  @ApiOperation({
    summary: 'Issue tracker delivery log',
    description:
      'Outbound calls to trackers, newest first, with their status and last error. Optionally only those of one connection.',
  })
  @ApiPaginatedResponse(IntegrationDeliveryResponseDto)
  async listDeliveries(
    @CurrentWorkspace() workspace: WorkspaceOrm,
    @Query() query: ListDeliveriesQueryDto
  ) {
    const result = await this.deliveryService.listByWorkspaceId(
      workspace.id,
      query.page,
      query.perPage,
      query.status,
      query.connectionId
    );
    return toPaginatedDto(IntegrationDeliveryResponseDto, result);
  }

  @Post('deliveries/:deliveryId/retry')
  @HttpCode(200)
  @UseGuards(
    WorkspaceWriteGuard,
    FeatureGuard,
    IntegrationDeliveryExistsGuard,
    IntegrationDeliveryRetryableGuard
  )
  @RequiresFeature(LicenseFeature.ISSUE_TRACKER_INTEGRATIONS)
  @ApiParam({ name: 'deliveryId', format: 'uuid', description: 'Delivery id.' })
  @ApiOperation({
    summary: 'Retry a failed delivery',
    description:
      'Queues a delivery Statter gave up on (`dead`) again with a fresh set of attempts; it is sent on the next run once its connection is active. 409 for any other status. Requires write access.',
  })
  @ApiOkResponse({ type: IntegrationDeliveryResponseDto })
  async retryDelivery(
    @Param('deliveryId', ParseUUIDPipe) _deliveryId: string,
    @CurrentWorkspace() workspace: WorkspaceOrm,
    @CurrentUser() user: UserOrm,
    @CurrentIntegrationDelivery() delivery: IntegrationDeliveryOrm,
    @Req() request: Request
  ) {
    const requeued = await this.deliveryService.requeueDeadByIdAndWorkspaceId(
      delivery.id,
      workspace.id
    );
    if (!requeued) throw new ConflictException('Only failed deliveries can be retried');

    this.eventEmitter.emit(
      AUDIT_RECORD_EVENT,
      buildAuditEvent(request, {
        workspaceId: workspace.id,
        userId: user.id,
        userEmail: user.email,
        action: AuditLogAction.INTEGRATION_UPDATED,
        targetType: 'integration',
        targetId: delivery.connectionId,
        targetLabel: delivery.variant,
        metadata: { deliveryId: delivery.id, deliveryRetried: true },
      })
    );

    const updated = await this.deliveryService.findByIdAndWorkspaceId(delivery.id, workspace.id);
    return toDto(IntegrationDeliveryResponseDto, updated ?? delivery);
  }

  @Get('targets')
  @ApiOperation({
    summary: 'List every issue tracker target of the workspace',
    description: 'Across all connections — what routing rules can point at.',
  })
  @ApiOkResponse({ type: IntegrationTargetResponseDto, isArray: true })
  async listAllTargets(@CurrentWorkspace() workspace: WorkspaceOrm) {
    const targets = await this.targetService.findAllByWorkspaceId(workspace.id);
    return targets.map((target) => toDto(IntegrationTargetResponseDto, target));
  }

  @Get(':integrationId')
  @UseGuards(IntegrationConnectionExistsGuard)
  @ApiParam({ name: 'integrationId', format: 'uuid', description: 'Connection id.' })
  @ApiOperation({ summary: 'Get an issue tracker connection' })
  @ApiOkResponse({ type: IntegrationConnectionResponseDto })
  getById(
    @Param('integrationId', ParseUUIDPipe) _integrationId: string,
    @CurrentIntegrationConnection() connection: IntegrationConnectionOrm
  ) {
    return this.respond(connection);
  }

  @Patch(':integrationId')
  @UseGuards(WorkspaceWriteGuard, IntegrationConnectionExistsGuard)
  @ApiParam({ name: 'integrationId', format: 'uuid', description: 'Connection id.' })
  @ApiOperation({
    summary: 'Rename an issue tracker connection',
    description: 'Requires write access.',
  })
  @ApiOkResponse({ type: IntegrationConnectionResponseDto })
  async update(
    @Param('integrationId', ParseUUIDPipe) _integrationId: string,
    @CurrentWorkspace() workspace: WorkspaceOrm,
    @CurrentUser() user: UserOrm,
    @CurrentIntegrationConnection() connection: IntegrationConnectionOrm,
    @Body() dto: UpdateIntegrationDto,
    @Req() request: Request
  ) {
    const updated = await this.connectionService.updateById(connection.id, { name: dto.name });

    this.eventEmitter.emit(
      AUDIT_RECORD_EVENT,
      buildAuditEvent(request, {
        workspaceId: workspace.id,
        userId: user.id,
        userEmail: user.email,
        action: AuditLogAction.INTEGRATION_UPDATED,
        targetType: 'integration',
        targetId: connection.id,
        targetLabel: updated.name,
        metadata: { provider: connection.provider },
      })
    );

    return this.respond(updated);
  }

  @Delete(':integrationId')
  @UseGuards(WorkspaceWriteGuard, IntegrationConnectionExistsGuard)
  @ApiParam({ name: 'integrationId', format: 'uuid', description: 'Connection id.' })
  @ApiOperation({
    summary: 'Disconnect an issue tracker',
    description:
      'Deletes the connection, its credentials, targets and pending deliveries. Incident ↔ issue links are kept as history. Requires write access.',
  })
  @ApiOkResponse({ type: SuccessResponseDto })
  async remove(
    @Param('integrationId', ParseUUIDPipe) _integrationId: string,
    @CurrentWorkspace() workspace: WorkspaceOrm,
    @CurrentUser() user: UserOrm,
    @CurrentIntegrationConnection() connection: IntegrationConnectionOrm,
    @Req() request: Request
  ) {
    const targets = await this.targetService.findAllByConnectionIdAndWorkspaceId(
      connection.id,
      workspace.id
    );
    const withSecrets = await this.connectionService.findWithSecretsByIdAndWorkspaceId(
      connection.id,
      workspace.id
    );

    await this.connectionService.transaction(async (manager) => {
      await this.notificationRuleService.removeIntegrationTargetIds(
        workspace.id,
        targets.map((target) => target.id),
        manager
      );
      await this.connectionService.deleteById(connection.id, manager);
    });

    await this.githubApp.invalidateToken(connection.id);
    await this.eventEmitter.emitAsync(INTEGRATION_TARGETS_REMOVED_EVENT, {
      workspaceId: workspace.id,
      connectionId: connection.id,
      connection: withSecrets ?? undefined,
      hooks: targets.flatMap((target) =>
        target.config.webhookId
          ? [{ containerId: target.containerId, hookId: target.config.webhookId }]
          : []
      ),
    });

    this.eventEmitter.emit(
      AUDIT_RECORD_EVENT,
      buildAuditEvent(request, {
        workspaceId: workspace.id,
        userId: user.id,
        userEmail: user.email,
        action: AuditLogAction.INTEGRATION_DISCONNECTED,
        targetType: 'integration',
        targetId: connection.id,
        targetLabel: connection.name,
        metadata: { provider: connection.provider },
      })
    );

    return { success: true };
  }

  @Post(':integrationId/test')
  @HttpCode(200)
  @UseGuards(WorkspaceWriteGuard, IntegrationConnectionExistsGuard)
  @ApiParam({ name: 'integrationId', format: 'uuid', description: 'Connection id.' })
  @ApiOperation({
    summary: 'Test an issue tracker connection',
    description: 'Calls the tracker with the stored credentials. Requires write access.',
  })
  @ApiOkResponse({ type: IntegrationTestResponseDto })
  async test(
    @Param('integrationId', ParseUUIDPipe) _integrationId: string,
    @CurrentWorkspace() workspace: WorkspaceOrm,
    @CurrentIntegrationConnection() connection: IntegrationConnectionOrm
  ) {
    const provider = this.registry.get(connection.provider);
    const withSecrets = await this.connectionService.findWithSecretsByIdAndWorkspaceId(
      connection.id,
      workspace.id
    );

    if (!provider || !withSecrets) {
      throw new NotFoundException('Integration not found');
    }

    try {
      const context = buildProviderContext(
        withSecrets,
        parseKeyring(this.configService.get<string>('integrations.secretsKeys'))
      );
      const identity = await provider.testConnection(context);
      await this.connectionService.updateById(connection.id, {
        externalAccountName: identity.accountName,
        lastError: null,
        lastErrorAt: null,
      });
      return toDto(IntegrationTestResponseDto, {
        ok: true,
        accountName: identity.accountName,
        error: null,
      });
    } catch (error) {
      this.logger.warn(
        `Test of connection=${connection.id} failed: ${describeDeliveryError(error)}`
      );
      const message = describeProviderFailure(error, provider.displayName);
      await this.connectionService.recordError(connection.id, message);
      return toDto(IntegrationTestResponseDto, { ok: false, accountName: null, error: message });
    }
  }

  @Post(':integrationId/reauthorize')
  @HttpCode(200)
  @UseGuards(WorkspaceWriteGuard, IntegrationConnectionExistsGuard, IntegrationConnectionOauthGuard)
  @ApiParam({ name: 'integrationId', format: 'uuid', description: 'Connection id.' })
  @ApiOperation({
    summary: 'Reauthorize or continue an OAuth application connection',
    description:
      'Returns a fresh authorization URL for the same connection, reusing its stored application credentials — to reconnect an expired one or to finish an unfinished setup. Nothing changes until the authorization completes. Requires write access.',
  })
  @ApiOkResponse({ type: OauthAuthorizationResponseDto })
  async reauthorize(
    @Param('integrationId', ParseUUIDPipe) _integrationId: string,
    @CurrentWorkspace() workspace: WorkspaceOrm,
    @CurrentUser() user: UserOrm,
    @CurrentIntegrationConnection() connection: IntegrationConnectionOrm
  ) {
    const withSecrets = await this.connectionService.findWithSecretsByIdAndWorkspaceId(
      connection.id,
      workspace.id
    );
    if (!withSecrets) throw new NotFoundException('Integration not found');

    const { appId } = openCredentials(
      withSecrets.credentials,
      parseKeyring(this.configService.get<string>('integrations.secretsKeys'))
    );

    const pkce = createPkce();
    const state = await this.stateService.issue(
      {
        connectionId: connection.id,
        workspaceId: workspace.id,
        userId: user.id,
        purpose:
          connection.status === IntegrationConnectionStatus.PENDING_SETUP ? 'oauth' : 'reauth',
      },
      pkce.verifier
    );

    return toDto(OauthAuthorizationResponseDto, {
      connectionId: connection.id,
      url: buildGitlabAuthorizeUrl({
        baseUrl: connection.baseUrl,
        clientId: appId ?? '',
        redirectUri: buildApiUrl(this.configService, 'integrations/connect/gitlab/callback'),
        state,
        challenge: pkce.challenge,
      }),
    });
  }

  @Post(':integrationId/rotate-webhook-secret')
  @HttpCode(200)
  @UseGuards(
    WorkspaceWriteGuard,
    IntegrationConnectionExistsGuard,
    IntegrationWebhookSecretRotatableGuard
  )
  @ApiParam({ name: 'integrationId', format: 'uuid', description: 'Connection id.' })
  @ApiOperation({
    summary: 'Rotate the inbound webhook secret',
    description:
      'Replaces the secret inbound webhooks are verified with and returns it once. Update it on the tracker right away. Requires write access.',
  })
  @ApiOkResponse({ type: WebhookSecretResponseDto })
  async rotateWebhookSecret(
    @Param('integrationId', ParseUUIDPipe) _integrationId: string,
    @CurrentWorkspace() workspace: WorkspaceOrm,
    @CurrentUser() user: UserOrm,
    @CurrentIntegrationConnection() connection: IntegrationConnectionOrm,
    @Req() request: Request
  ) {
    const webhookSecret = generateWebhookSecret();
    await this.connectionService.updateById(connection.id, {
      webhookSecret: sealSecretWithKeyring(
        webhookSecret,
        parseKeyring(this.configService.get<string>('integrations.secretsKeys'))
      ),
    });
    await this.eventEmitter.emitAsync(INTEGRATION_WEBHOOK_SECRET_ROTATED_EVENT, {
      workspaceId: workspace.id,
      connectionId: connection.id,
    });

    this.eventEmitter.emit(
      AUDIT_RECORD_EVENT,
      buildAuditEvent(request, {
        workspaceId: workspace.id,
        userId: user.id,
        userEmail: user.email,
        action: AuditLogAction.INTEGRATION_UPDATED,
        targetType: 'integration',
        targetId: connection.id,
        targetLabel: connection.name,
        metadata: { provider: connection.provider, webhookSecretRotated: true },
      })
    );

    return toDto(WebhookSecretResponseDto, {
      webhookUrl: buildWebhookUrl(this.configService, connection.provider, connection.id),
      webhookSecret,
    });
  }

  private toResponse(connection: IntegrationConnectionOrm, lastDeliveredAt: Date | null) {
    return toDto(IntegrationConnectionResponseDto, { ...connection, lastDeliveredAt });
  }

  private async respond(connection: IntegrationConnectionOrm) {
    const lastDelivered = await this.deliveryService.findLastDeliveredAtByWorkspaceId(
      connection.workspaceId,
      [connection.id]
    );
    return this.toResponse(connection, lastDelivered.get(connection.id) ?? null);
  }
}
