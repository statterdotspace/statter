// SPDX-License-Identifier: LicenseRef-Statter-Proprietary
import {
  Body,
  Controller,
  Delete,
  Get,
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
import {
  ApiCreatedResponse,
  ApiOkResponse,
  ApiOperation,
  ApiParam,
  ApiTags,
} from '@nestjs/swagger';
import {
  IncidentSeverity,
  IntegrationConnectionOrm,
  IntegrationTargetConfig,
  IntegrationTargetOrm,
  UserOrm,
  WorkspaceOrm,
} from '@statter/database';
import { toDto } from '@statter/utils';
import type { Request } from 'express';
import { Auth } from '../../../auth/decorators/auth.decorator';
import { CurrentUser } from '../../../auth/decorators/current-user.decorator';
import { AuditLogAction } from '../../../core/audit/audit-log-actions.constant';
import { AUDIT_RECORD_EVENT } from '../../../core/audit/audit-record.event';
import { buildAuditEvent } from '../../../core/audit/build-audit-event';
import { SuccessResponseDto } from '../../../core/swagger/success-response.dto';
import { ApiWorkspaceScoped } from '../../../core/swagger/swagger.decorators';
import { SWAGGER_TAGS } from '../../../core/swagger/swagger.tags';
import { NotificationRuleService } from '../../../notifications/services/notification-rule.service';
import { CurrentWorkspace } from '../../../workspace/decorators/current-workspace.decorator';
import { WorkspaceExistsGuard } from '../../../workspace/guards/workspace-exists.guard';
import { WorkspaceHeaderGuard } from '../../../workspace/guards/workspace-header.guard';
import { WorkspaceMemberGuard } from '../../../workspace/guards/workspace-member.guard';
import { WorkspaceWriteGuard } from '../../../workspace/guards/workspace-write.guard';
import { CurrentIntegrationConnection } from '../decorators/current-integration-connection.decorator';
import { CurrentIntegrationTarget } from '../decorators/current-integration-target.decorator';
import {
  CreateIntegrationTargetDto,
  UpdateIntegrationTargetDto,
} from '../dto/request/integration-target.dto';
import { ListContainersQueryDto } from '../dto/request/list-containers-query.dto';
import {
  ExternalContainerResponseDto,
  ExternalFieldOptionsResponseDto,
} from '../dto/response/external-options-response.dto';
import { IntegrationTargetResponseDto } from '../dto/response/integration-target-response.dto';
import {
  INTEGRATION_TARGET_CREATED_EVENT,
  INTEGRATION_TARGETS_REMOVED_EVENT,
} from '../events/integration-webhook.events';
import { IntegrationConnectionSetUpGuard } from '../guards/integration-connection-set-up.guard';
import { IntegrationConnectionExistsGuard } from '../guards/integration-connection-exists.guard';
import { IntegrationTargetConfigGuard } from '../guards/integration-target-config.guard';
import { IntegrationTargetExistsGuard } from '../guards/integration-target-exists.guard';
import { IssueTrackerRegistry } from '../issue-tracker.registry';
import { loadProviderContext } from '../lib/integration-context';
import { toUnprocessable } from '../lib/provider-errors';
import { IntegrationContainerGuard } from '../guards/integration-container.guard';
import { IntegrationConnectionService } from '../services/integration-connection.service';
import { IntegrationTargetService } from '../../../notifications/services/integration-target.service';

@ApiTags(SWAGGER_TAGS.INTEGRATIONS)
@ApiWorkspaceScoped()
@ApiParam({ name: 'integrationId', format: 'uuid', description: 'Connection id.' })
@Controller('integrations/:integrationId/targets')
@UseGuards(
  WorkspaceHeaderGuard,
  WorkspaceExistsGuard,
  WorkspaceMemberGuard,
  IntegrationConnectionExistsGuard,
  IntegrationConnectionSetUpGuard
)
@Auth()
export class IntegrationTargetController {
  constructor(
    private readonly connectionService: IntegrationConnectionService,
    private readonly targetService: IntegrationTargetService,
    private readonly notificationRuleService: NotificationRuleService,
    private readonly registry: IssueTrackerRegistry,
    private readonly configService: ConfigService,
    private readonly eventEmitter: EventEmitter2
  ) {}

  @Get()
  @ApiOperation({ summary: 'List targets of a connection' })
  @ApiOkResponse({ type: IntegrationTargetResponseDto, isArray: true })
  async list(
    @Param('integrationId', ParseUUIDPipe) _integrationId: string,
    @CurrentIntegrationConnection() connection: IntegrationConnectionOrm
  ) {
    const targets = await this.targetService.findAllByConnectionIdAndWorkspaceId(
      connection.id,
      connection.workspaceId
    );
    return targets.map((target) => toDto(IntegrationTargetResponseDto, target));
  }

  @Get('options')
  @UseGuards(WorkspaceWriteGuard)
  @ApiOperation({
    summary: 'Browse containers on the tracker',
    description: 'Repositories, projects or teams the connection can file issues into.',
  })
  @ApiOkResponse({ type: ExternalContainerResponseDto, isArray: true })
  async listContainers(
    @Param('integrationId', ParseUUIDPipe) _integrationId: string,
    @CurrentIntegrationConnection() connection: IntegrationConnectionOrm,
    @Query() query: ListContainersQueryDto
  ) {
    const { provider, context } = await this.getProvider(connection);
    const containers = await provider
      .listContainers(context, query.query)
      .catch((error: unknown) => toUnprocessable(error, provider.displayName));
    return containers.map((container) => toDto(ExternalContainerResponseDto, container));
  }

  @Get('options/:containerId/fields')
  @UseGuards(WorkspaceWriteGuard)
  @ApiParam({
    name: 'containerId',
    description: 'Container id, URL-encoded (`owner%2Frepo` on GitHub).',
  })
  @ApiOperation({
    summary: 'Fields of a container',
    description: 'Labels the severity mapping can use.',
  })
  @ApiOkResponse({ type: ExternalFieldOptionsResponseDto })
  async listFieldOptions(
    @Param('integrationId', ParseUUIDPipe) _integrationId: string,
    @Param('containerId') containerId: string,
    @CurrentIntegrationConnection() connection: IntegrationConnectionOrm
  ) {
    const { provider, context } = await this.getProvider(connection);
    const options = await provider
      .listFieldOptions(context, containerId)
      .catch((error: unknown) => toUnprocessable(error, provider.displayName));
    return toDto(ExternalFieldOptionsResponseDto, options);
  }

  @Post()
  @UseGuards(WorkspaceWriteGuard, IntegrationTargetConfigGuard, IntegrationContainerGuard)
  @ApiOperation({
    summary: 'Create a target',
    description:
      'Checks the container is reachable with the connection, then saves it. With `createRule: true`, also adds a routing rule filing SEV-1 and SEV-2 incidents into it. Requires write access.',
  })
  @ApiCreatedResponse({ type: IntegrationTargetResponseDto })
  async create(
    @Param('integrationId', ParseUUIDPipe) _integrationId: string,
    @CurrentWorkspace() workspace: WorkspaceOrm,
    @CurrentUser() user: UserOrm,
    @CurrentIntegrationConnection() connection: IntegrationConnectionOrm,
    @Body() dto: CreateIntegrationTargetDto,
    @Req() request: Request
  ) {
    const name = dto.name ?? dto.containerName ?? dto.containerId;
    const target = await this.targetService.transaction(async (manager) => {
      const created = await this.targetService.create(
        {
          workspaceId: workspace.id,
          connectionId: connection.id,
          name,
          containerId: dto.containerId,
          containerName: dto.containerName ?? dto.containerId,
          config: dto.config as unknown as IntegrationTargetConfig,
          enabled: dto.enabled ?? true,
        },
        manager
      );

      if (dto.createRule) {
        await this.notificationRuleService.create(
          {
            workspaceId: workspace.id,
            name: `File SEV-1/SEV-2 into ${name}`,
            enabled: true,
            order: 0,
            conditions: { severities: [IncidentSeverity.SEV1, IncidentSeverity.SEV2] },
            notificationIds: [],
            integrationTargetIds: [created.id],
            escalationPolicyId: null,
            continueEvaluating: true,
          },
          manager
        );
      }
      return created;
    });

    this.emitAudit(request, workspace, user, AuditLogAction.INTEGRATION_TARGET_CREATED, target, {
      provider: connection.provider,
      containerId: target.containerId,
      createRule: dto.createRule ?? false,
    });

    await this.eventEmitter.emitAsync(INTEGRATION_TARGET_CREATED_EVENT, {
      workspaceId: workspace.id,
      connectionId: connection.id,
      targetId: target.id,
    });
    const registered = await this.targetService.findByIdAndConnectionIdAndWorkspaceId(
      target.id,
      connection.id,
      workspace.id
    );

    return toDto(IntegrationTargetResponseDto, registered ?? target);
  }

  @Patch(':targetId')
  @UseGuards(
    WorkspaceWriteGuard,
    IntegrationTargetExistsGuard,
    IntegrationTargetConfigGuard,
    IntegrationContainerGuard
  )
  @ApiParam({ name: 'targetId', format: 'uuid', description: 'Target id.' })
  @ApiOperation({ summary: 'Update a target', description: 'Requires write access.' })
  @ApiOkResponse({ type: IntegrationTargetResponseDto })
  async update(
    @Param('integrationId', ParseUUIDPipe) _integrationId: string,
    @Param('targetId', ParseUUIDPipe) _targetId: string,
    @CurrentWorkspace() workspace: WorkspaceOrm,
    @CurrentUser() user: UserOrm,
    @CurrentIntegrationTarget() target: IntegrationTargetOrm,
    @Body() dto: UpdateIntegrationTargetDto,
    @Req() request: Request
  ) {
    const updated = await this.targetService.updateById(target.id, {
      name: dto.name,
      enabled: dto.enabled,
      config: dto.config
        ? ({
            ...dto.config,
            webhookId: target.config.webhookId ?? null,
          } as unknown as IntegrationTargetConfig)
        : undefined,
    });

    this.emitAudit(request, workspace, user, AuditLogAction.INTEGRATION_TARGET_UPDATED, updated);

    return toDto(IntegrationTargetResponseDto, updated);
  }

  @Delete(':targetId')
  @UseGuards(WorkspaceWriteGuard, IntegrationTargetExistsGuard)
  @ApiParam({ name: 'targetId', format: 'uuid', description: 'Target id.' })
  @ApiOperation({
    summary: 'Delete a target',
    description:
      'Removes the target and takes it out of every routing rule. Existing issue links stay as history. Requires write access.',
  })
  @ApiOkResponse({ type: SuccessResponseDto })
  async remove(
    @Param('integrationId', ParseUUIDPipe) _integrationId: string,
    @Param('targetId', ParseUUIDPipe) _targetId: string,
    @CurrentWorkspace() workspace: WorkspaceOrm,
    @CurrentUser() user: UserOrm,
    @CurrentIntegrationTarget() target: IntegrationTargetOrm,
    @Req() request: Request
  ) {
    await this.targetService.transaction(async (manager) => {
      await this.notificationRuleService.removeIntegrationTargetIds(
        workspace.id,
        [target.id],
        manager
      );
      await this.targetService.deleteById(target.id, manager);
    });

    if (target.config.webhookId) {
      await this.eventEmitter.emitAsync(INTEGRATION_TARGETS_REMOVED_EVENT, {
        workspaceId: workspace.id,
        connectionId: target.connectionId,
        hooks: [{ containerId: target.containerId, hookId: target.config.webhookId }],
      });
    }

    this.emitAudit(request, workspace, user, AuditLogAction.INTEGRATION_TARGET_DELETED, target);

    return { success: true };
  }

  private async getProvider(connection: IntegrationConnectionOrm) {
    const loaded = await loadProviderContext(connection, {
      connectionService: this.connectionService,
      registry: this.registry,
      configService: this.configService,
    });
    if (!loaded) throw new NotFoundException('Integration not found');
    return loaded;
  }

  private emitAudit(
    request: Request,
    workspace: WorkspaceOrm,
    user: UserOrm,
    action: AuditLogAction,
    target: IntegrationTargetOrm,
    metadata?: Record<string, unknown>
  ) {
    this.eventEmitter.emit(
      AUDIT_RECORD_EVENT,
      buildAuditEvent(request, {
        workspaceId: workspace.id,
        userId: user.id,
        userEmail: user.email,
        action,
        targetType: 'integration_target',
        targetId: target.id,
        targetLabel: target.name,
        metadata: metadata ?? null,
      })
    );
  }
}
