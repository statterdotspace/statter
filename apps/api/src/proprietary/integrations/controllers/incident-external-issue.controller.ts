// SPDX-License-Identifier: LicenseRef-Statter-Proprietary
import {
  Body,
  Controller,
  Delete,
  Get,
  HttpCode,
  Param,
  ParseUUIDPipe,
  Post,
  Req,
  UseGuards,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { EventEmitter2 } from '@nestjs/event-emitter';
import {
  ApiAcceptedResponse,
  ApiOkResponse,
  ApiOperation,
  ApiParam,
  ApiTags,
} from '@nestjs/swagger';
import {
  IncidentExternalIssueOrm,
  IncidentOrm,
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
import { CurrentIncident } from '../../../incident/decorators/current-incident.decorator';
import { WorkspaceIncidentExistsGuard } from '../../../incident/guards/workspace-incident-exists.guard';
import { TagService } from '../../../tag/tag.service';
import { CurrentWorkspace } from '../../../workspace/decorators/current-workspace.decorator';
import { WorkspaceExistsGuard } from '../../../workspace/guards/workspace-exists.guard';
import { WorkspaceHeaderGuard } from '../../../workspace/guards/workspace-header.guard';
import { WorkspaceMemberGuard } from '../../../workspace/guards/workspace-member.guard';
import { WorkspaceWriteGuard } from '../../../workspace/guards/workspace-write.guard';
import { CurrentIncidentExternalIssue } from '../decorators/current-incident-external-issue.decorator';
import { CurrentIntegrationTarget } from '../decorators/current-integration-target.decorator';
import { CreateExternalIssueDto } from '../dto/request/create-external-issue.dto';
import { IncidentExternalIssueResponseDto } from '../dto/response/incident-external-issue-response.dto';
import { QueuedResponseDto } from '../dto/response/queued-response.dto';
import { BodyIntegrationTargetExistsGuard } from '../guards/body-integration-target-exists.guard';
import { IncidentExternalIssueExistsGuard } from '../guards/incident-external-issue-exists.guard';
import { IncidentExternalIssueNotLinkedGuard } from '../guards/incident-external-issue-not-linked.guard';
import { buildCreateIssueDelivery, buildIncidentLink } from '../lib/build-deliveries';
import { IncidentExternalIssueService } from '../services/incident-external-issue.service';
import { IntegrationDeliveryService } from '../services/integration-delivery.service';

@ApiTags(SWAGGER_TAGS.INTEGRATIONS)
@ApiWorkspaceScoped()
@ApiParam({ name: 'incidentId', format: 'uuid', description: 'Incident id.' })
@Controller('incidents/:incidentId/external-issues')
@UseGuards(
  WorkspaceHeaderGuard,
  WorkspaceExistsGuard,
  WorkspaceMemberGuard,
  WorkspaceIncidentExistsGuard
)
@Auth()
export class IncidentExternalIssueController {
  constructor(
    private readonly externalIssueService: IncidentExternalIssueService,
    private readonly deliveryService: IntegrationDeliveryService,
    private readonly tagService: TagService,
    private readonly configService: ConfigService,
    private readonly eventEmitter: EventEmitter2
  ) {}

  @Get()
  @ApiOperation({ summary: 'List issues linked to an incident' })
  @ApiOkResponse({ type: IncidentExternalIssueResponseDto, isArray: true })
  async list(
    @Param('incidentId', ParseUUIDPipe) _incidentId: string,
    @CurrentIncident() incident: IncidentOrm
  ) {
    const links = await this.externalIssueService.findAllByIncidentIdAndWorkspaceId(
      incident.id,
      incident.workspaceId
    );
    return links.map((link) => toDto(IncidentExternalIssueResponseDto, link));
  }

  @Post()
  @HttpCode(202)
  @UseGuards(
    WorkspaceWriteGuard,
    BodyIntegrationTargetExistsGuard,
    IncidentExternalIssueNotLinkedGuard
  )
  @ApiOperation({
    summary: 'File the incident into a target',
    description:
      'Queues the issue creation; it shows up in the list once the tracker confirms it. Requires write access.',
  })
  @ApiAcceptedResponse({ type: QueuedResponseDto })
  async create(
    @Body() _dto: CreateExternalIssueDto,
    @Param('incidentId', ParseUUIDPipe) _incidentId: string,
    @CurrentWorkspace() workspace: WorkspaceOrm,
    @CurrentUser() user: UserOrm,
    @CurrentIncident() incident: IncidentOrm,
    @CurrentIntegrationTarget() target: IntegrationTargetOrm
  ) {
    const tags = await this.tagService.findNamesByMonitorId(incident.monitorId);

    await this.deliveryService.enqueueOrRevive(
      buildCreateIssueDelivery({
        incident,
        monitor: incident.monitor,
        target,
        tags,
        incidentUrl: buildIncidentLink(
          this.configService.get<string>('app.frontendUrl'),
          workspace.slug,
          incident
        ),
        origin: 'manual',
        createdById: user.id,
      })
    );

    return { queued: true };
  }

  @Delete(':externalIssueId')
  @UseGuards(WorkspaceWriteGuard, IncidentExternalIssueExistsGuard)
  @ApiParam({ name: 'externalIssueId', format: 'uuid', description: 'Link id.' })
  @ApiOperation({
    summary: 'Unlink an issue',
    description:
      'Stops syncing the incident with this issue. The issue itself is left as it is on the tracker. Requires write access.',
  })
  @ApiOkResponse({ type: SuccessResponseDto })
  async unlink(
    @Param('incidentId', ParseUUIDPipe) _incidentId: string,
    @Param('externalIssueId', ParseUUIDPipe) _externalIssueId: string,
    @CurrentWorkspace() workspace: WorkspaceOrm,
    @CurrentUser() user: UserOrm,
    @CurrentIncidentExternalIssue() link: IncidentExternalIssueOrm,
    @Req() request: Request
  ) {
    await this.externalIssueService.deleteById(link.id);

    this.eventEmitter.emit(
      AUDIT_RECORD_EVENT,
      buildAuditEvent(request, {
        workspaceId: workspace.id,
        userId: user.id,
        userEmail: user.email,
        action: AuditLogAction.INCIDENT_EXTERNAL_ISSUE_UNLINKED,
        targetType: 'incident_external_issue',
        targetId: link.id,
        targetLabel: link.externalKey,
        metadata: { incidentId: link.incidentId, provider: link.provider },
      })
    );

    return { success: true };
  }
}
