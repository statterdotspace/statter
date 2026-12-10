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
  UseGuards,
} from '@nestjs/common';
import { ApiOkResponse, ApiOperation, ApiParam, ApiTags } from '@nestjs/swagger';
import { NotificationRuleOrm, WorkspaceOrm } from '@statter/database';
import { Auth } from '../../auth/decorators/auth.decorator';
import { CurrentWorkspace } from '../../workspace/decorators/current-workspace.decorator';
import { WorkspaceExistsGuard } from '../../workspace/guards/workspace-exists.guard';
import { WorkspaceHeaderGuard } from '../../workspace/guards/workspace-header.guard';
import { WorkspaceMemberGuard } from '../../workspace/guards/workspace-member.guard';
import { WorkspaceWriteGuard } from '../../workspace/guards/workspace-write.guard';
import { CurrentNotificationRule } from '../decorators/current-notification-rule.decorator';
import {
  CreateNotificationRuleDto,
  UpdateNotificationRuleDto,
} from '../dto/request/notification-rule.dto';
import { BodyEscalationPolicyExistsGuard } from '../guards/body-escalation-policy-exists.guard';
import { NotificationRuleExistsGuard } from '../guards/notification-rule-exists.guard';
import { RuleTargetsExistGuard } from '../guards/rule-targets-exist.guard';
import { RuleIntegrationTargetsExistGuard } from '../guards/rule-integration-targets-exist.guard';
import { RuleRoutingShapeGuard } from '../guards/rule-routing-shape.guard';
import { NotificationRuleService } from '../services/notification-rule.service';
import { NotificationsService } from '../services/notifications.service';
import { NotificationsDispatcher } from '../notifications.dispatcher';
import { buildSampleNotificationPayload } from '../helpers/build-sample-payload';
import { SWAGGER_TAGS } from '../../core/swagger/swagger.tags';
import { SuccessResponseDto } from '../../core/swagger/success-response.dto';
import { ApiWorkspaceScoped } from '../../core/swagger/swagger.decorators';

@ApiTags(SWAGGER_TAGS.NOTIFICATIONS)
@ApiWorkspaceScoped()
@Controller('notification-rules')
@UseGuards(WorkspaceHeaderGuard, WorkspaceExistsGuard, WorkspaceMemberGuard)
@Auth()
export class NotificationRuleController {
  constructor(
    private readonly notificationRuleService: NotificationRuleService,
    private readonly notificationsService: NotificationsService,
    private readonly dispatcher: NotificationsDispatcher
  ) {}

  @Get()
  @ApiOperation({
    summary: 'List notification rules',
    description: 'Routing rules that map incident conditions to notification channels.',
  })
  @ApiOkResponse({ description: 'Array of notification rules.' })
  list(@CurrentWorkspace() workspace: WorkspaceOrm) {
    return this.notificationRuleService.findAllByWorkspaceId(workspace.id);
  }

  @Post()
  @UseGuards(
    WorkspaceWriteGuard,
    RuleTargetsExistGuard,
    RuleIntegrationTargetsExistGuard,
    RuleRoutingShapeGuard,
    BodyEscalationPolicyExistsGuard
  )
  @ApiOperation({
    summary: 'Create a notification rule',
    description: 'Creates a routing rule. Requires write access.',
  })
  @ApiOkResponse({ description: 'The created notification rule.' })
  create(@CurrentWorkspace() workspace: WorkspaceOrm, @Body() dto: CreateNotificationRuleDto) {
    return this.notificationRuleService.create({
      workspaceId: workspace.id,
      name: dto.name,
      enabled: dto.enabled ?? true,
      order: dto.order ?? 0,
      conditions: dto.conditions ?? {},
      notificationIds: dto.notificationIds,
      integrationTargetIds: dto.integrationTargetIds ?? [],
      escalationPolicyId: dto.escalationPolicyId ?? null,
      continueEvaluating: dto.continueEvaluating ?? false,
    });
  }

  @Get(':ruleId')
  @UseGuards(NotificationRuleExistsGuard)
  @ApiParam({ name: 'ruleId', format: 'uuid', description: 'Notification rule id.' })
  @ApiOperation({ summary: 'Get a notification rule by id' })
  @ApiOkResponse({ description: 'The notification rule.' })
  getById(
    @Param('ruleId', ParseUUIDPipe) _ruleId: string,
    @CurrentNotificationRule() rule: NotificationRuleOrm
  ) {
    return rule;
  }

  @Patch(':ruleId')
  @UseGuards(
    WorkspaceWriteGuard,
    NotificationRuleExistsGuard,
    RuleTargetsExistGuard,
    RuleIntegrationTargetsExistGuard,
    RuleRoutingShapeGuard,
    BodyEscalationPolicyExistsGuard
  )
  @ApiParam({ name: 'ruleId', format: 'uuid', description: 'Notification rule id.' })
  @ApiOperation({
    summary: 'Update a notification rule',
    description: 'Updates a routing rule. Requires write access.',
  })
  @ApiOkResponse({ description: 'The updated notification rule.' })
  update(
    @Param('ruleId', ParseUUIDPipe) _ruleId: string,
    @CurrentNotificationRule() rule: NotificationRuleOrm,
    @Body() dto: UpdateNotificationRuleDto
  ) {
    return this.notificationRuleService.updateById(rule.id, {
      ...dto,
      escalationPolicyId:
        dto.escalationPolicyId === undefined ? undefined : (dto.escalationPolicyId ?? null),
    });
  }

  @Delete(':ruleId')
  @UseGuards(WorkspaceWriteGuard, NotificationRuleExistsGuard)
  @ApiParam({ name: 'ruleId', format: 'uuid', description: 'Notification rule id.' })
  @ApiOperation({
    summary: 'Delete a notification rule',
    description: 'Deletes a routing rule. Requires write access.',
  })
  @ApiOkResponse({ type: SuccessResponseDto })
  async remove(
    @Param('ruleId', ParseUUIDPipe) _ruleId: string,
    @CurrentNotificationRule() rule: NotificationRuleOrm
  ) {
    await this.notificationRuleService.deleteById(rule.id);
    return { success: true };
  }

  /**
   * Pushes a clearly-labelled sample incident through the rule's real
   * destinations, so formatting, permissions and channel selection are
   * confirmed before an actual outage does it for you.
   */
  @Post(':ruleId/test')
  @UseGuards(WorkspaceWriteGuard, NotificationRuleExistsGuard)
  @ApiParam({ name: 'ruleId', format: 'uuid', description: 'Notification rule id.' })
  @ApiOperation({
    summary: 'Test a notification rule',
    description:
      'Pushes a labelled sample incident through the rule real destinations. Requires write access.',
  })
  @ApiOkResponse({
    description: 'Number of destinations tested and per-destination results.',
    schema: {
      type: 'object',
      properties: {
        sent: { type: 'number', example: 2 },
        results: { type: 'array', items: { type: 'object' } },
      },
    },
  })
  async test(
    @Param('ruleId', ParseUUIDPipe) _ruleId: string,
    @CurrentWorkspace() workspace: WorkspaceOrm,
    @CurrentNotificationRule() rule: NotificationRuleOrm
  ) {
    const targets = await this.notificationsService.findEnabledByIds(
      workspace.id,
      rule.notificationIds
    );

    if (targets.length === 0) {
      throw new NotFoundException('This rule has no enabled destinations to test');
    }

    const results = await this.dispatcher.deliver(
      targets,
      buildSampleNotificationPayload(workspace.id),
      null
    );

    return { sent: results.length, results };
  }
}
