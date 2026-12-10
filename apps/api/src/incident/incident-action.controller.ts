import { Body, Controller, Get, Param, ParseUUIDPipe, Post, UseGuards } from '@nestjs/common';
import { ApiOkResponse, ApiOperation, ApiParam, ApiTags } from '@nestjs/swagger';
import { EventEmitter2 } from '@nestjs/event-emitter';
import { IncidentEventType, IncidentOrm, UserOrm, WorkspaceOrm } from '@statter/database';
import { toDto } from '@statter/utils';
import { Auth } from '../auth/decorators/auth.decorator';
import { CurrentUser } from '../auth/decorators/current-user.decorator';
import { CurrentWorkspace } from '../workspace/decorators/current-workspace.decorator';
import { WorkspaceExistsGuard } from '../workspace/guards/workspace-exists.guard';
import { WorkspaceHeaderGuard } from '../workspace/guards/workspace-header.guard';
import { WorkspaceMemberGuard } from '../workspace/guards/workspace-member.guard';
import { WorkspaceWriteGuard } from '../workspace/guards/workspace-write.guard';
import { CurrentIncident } from './decorators/current-incident.decorator';
import { AssignIncidentDto } from './dto/request/assign-incident.dto';
import { CommentIncidentDto } from './dto/request/comment-incident.dto';
import { UpdateIncidentSeverityDto } from './dto/request/update-incident-severity.dto';
import { IncidentEventResponseDto } from './dto/response/incident-event-response.dto';
import { IncidentResponseDto } from './dto/response/incident-response.dto';
import {
  INCIDENT_ACKNOWLEDGED_EVENT,
  INCIDENT_RESOLVED_EVENT,
  INCIDENT_TIMELINE_EVENT,
  IncidentResolvedEvent,
  IncidentTimelineEvent,
} from './events/incident-lifecycle.events';
import { AssigneeIsMemberGuard } from './guards/assignee-is-member.guard';
import { IncidentNotAcknowledgedGuard } from './guards/incident-not-acknowledged.guard';
import { IncidentOpenGuard } from './guards/incident-open.guard';
import { WorkspaceIncidentExistsGuard } from './guards/workspace-incident-exists.guard';
import { IncidentEventService } from './incident-event.service';
import { IncidentService } from './incident.service';
import { SWAGGER_TAGS } from '../core/swagger/swagger.tags';
import { ApiWorkspaceScoped } from '../core/swagger/swagger.decorators';
import { NoteIncidentDto } from './dto/request/note-incident.dto';

/**
 * Acknowledge, assign, discuss and resolve an incident where it happened.
 * Every action appends to the timeline, which is what turns a post-mortem from
 * a writing task into a read.
 */
@ApiTags(SWAGGER_TAGS.INCIDENTS)
@ApiWorkspaceScoped()
@ApiParam({ name: 'incidentId', format: 'uuid', description: 'Incident id.' })
@Controller('incidents/:incidentId')
@UseGuards(
  WorkspaceHeaderGuard,
  WorkspaceExistsGuard,
  WorkspaceMemberGuard,
  WorkspaceIncidentExistsGuard
)
@Auth()
export class IncidentActionController {
  constructor(
    private readonly incidentService: IncidentService,
    private readonly incidentEventService: IncidentEventService,
    private readonly eventEmitter: EventEmitter2
  ) {}

  @Get('timeline')
  @ApiOperation({
    summary: 'Incident timeline',
    description: 'Chronological list of events recorded against the incident.',
  })
  @ApiOkResponse({ type: IncidentEventResponseDto, isArray: true })
  async timeline(
    @Param('incidentId', ParseUUIDPipe) _incidentId: string,
    @CurrentIncident() incident: IncidentOrm
  ) {
    const events = await this.incidentEventService.findByIncidentId(incident.id);
    return events.map((event) => toDto(IncidentEventResponseDto, event));
  }

  @Post('acknowledge')
  @UseGuards(WorkspaceWriteGuard, IncidentOpenGuard, IncidentNotAcknowledgedGuard)
  @ApiOperation({
    summary: 'Acknowledge incident',
    description: 'Acknowledges the incident, stopping escalation. Requires write access.',
  })
  @ApiOkResponse({ type: IncidentResponseDto })
  async acknowledge(
    @Param('incidentId', ParseUUIDPipe) _incidentId: string,
    @CurrentIncident() incident: IncidentOrm,
    @CurrentUser() user: UserOrm,
    @CurrentWorkspace() workspace: WorkspaceOrm
  ) {
    await this.incidentService.acknowledge(incident.id, user.id);

    const event = await this.incidentEventService.record({
      incidentId: incident.id,
      type: IncidentEventType.ACKNOWLEDGED,
      actorId: user.id,
      message: `Acknowledged by ${user.email}`,
      metadata: { stoppedAtTier: incident.escalationTier },
    });

    await this.eventEmitter.emitAsync(INCIDENT_ACKNOWLEDGED_EVENT, {
      workspaceId: workspace.id,
      incident,
      acknowledgedById: user.id,
      eventId: event.id,
    });

    const updated = await this.incidentService.findById(incident.id);
    return toDto(IncidentResponseDto, updated!);
  }

  @Post('assign')
  @UseGuards(WorkspaceWriteGuard, IncidentOpenGuard, AssigneeIsMemberGuard)
  @ApiOperation({
    summary: 'Assign incident',
    description: 'Assigns or unassigns the incident to a workspace member. Requires write access.',
  })
  @ApiOkResponse({ type: IncidentResponseDto })
  async assign(
    @Param('incidentId', ParseUUIDPipe) _incidentId: string,
    @CurrentIncident() incident: IncidentOrm,
    @CurrentUser() user: UserOrm,
    @CurrentWorkspace() workspace: WorkspaceOrm,
    @Body() dto: AssignIncidentDto
  ) {
    await this.incidentService.assign(incident.id, dto.assigneeId);

    const event = await this.incidentEventService.record({
      incidentId: incident.id,
      type: IncidentEventType.ASSIGNED,
      actorId: user.id,
      message: dto.assigneeId ? `Assigned to ${dto.assigneeId}` : 'Unassigned',
      metadata: { assigneeId: dto.assigneeId },
    });

    this.eventEmitter.emit(INCIDENT_TIMELINE_EVENT, {
      workspaceId: workspace.id,
      incident,
      event,
      actor: user,
    } satisfies IncidentTimelineEvent);

    const updated = await this.incidentService.findById(incident.id);
    return toDto(IncidentResponseDto, updated!);
  }

  @Post('comment')
  @UseGuards(WorkspaceWriteGuard)
  @ApiOperation({
    summary: 'Comment on incident',
    description: 'Appends a comment event to the incident timeline. Requires write access.',
  })
  @ApiOkResponse({ type: IncidentEventResponseDto })
  async comment(
    @Param('incidentId', ParseUUIDPipe) _incidentId: string,
    @CurrentIncident() incident: IncidentOrm,
    @CurrentUser() user: UserOrm,
    @CurrentWorkspace() workspace: WorkspaceOrm,
    @Body() dto: CommentIncidentDto
  ) {
    const event = await this.incidentEventService.record({
      incidentId: incident.id,
      type: IncidentEventType.COMMENTED,
      actorId: user.id,
      message: dto.message,
    });

    this.eventEmitter.emit(INCIDENT_TIMELINE_EVENT, {
      workspaceId: workspace.id,
      incident,
      event,
      actor: user,
    } satisfies IncidentTimelineEvent);

    return toDto(IncidentEventResponseDto, event);
  }

  @Post('note')
  @UseGuards(WorkspaceWriteGuard)
  @ApiOperation({
    summary: 'Note on incident',
    description: 'Appends a note event to the incident timeline. Requires write access.',
  })
  @ApiOkResponse({ type: IncidentEventResponseDto })
  async note(
    @Param('incidentId', ParseUUIDPipe) _incidentId: string,
    @CurrentIncident() incident: IncidentOrm,
    @CurrentUser() user: UserOrm,
    @Body() dto: NoteIncidentDto
  ) {
    const event = await this.incidentEventService.record({
      incidentId: incident.id,
      type: IncidentEventType.NOTED,
      actorId: user.id,
      message: dto.message,
    });

    return toDto(IncidentEventResponseDto, event);
  }

  @Post('severity')
  @UseGuards(WorkspaceWriteGuard, IncidentOpenGuard)
  @ApiOperation({
    summary: 'Change incident severity',
    description: 'Updates the incident severity and records the change. Requires write access.',
  })
  @ApiOkResponse({ type: IncidentResponseDto })
  async changeSeverity(
    @Param('incidentId', ParseUUIDPipe) _incidentId: string,
    @CurrentIncident() incident: IncidentOrm,
    @CurrentUser() user: UserOrm,
    @CurrentWorkspace() workspace: WorkspaceOrm,
    @Body() dto: UpdateIncidentSeverityDto
  ) {
    await this.incidentService.updateSeverity(incident.id, dto.severity);

    const event = await this.incidentEventService.record({
      incidentId: incident.id,
      type: IncidentEventType.SEVERITY_CHANGED,
      actorId: user.id,
      message: `Severity changed from ${incident.severity} to ${dto.severity}`,
      metadata: { from: incident.severity, to: dto.severity },
    });

    this.eventEmitter.emit(INCIDENT_TIMELINE_EVENT, {
      workspaceId: workspace.id,
      incident,
      event,
      actor: user,
    } satisfies IncidentTimelineEvent);

    const updated = await this.incidentService.findById(incident.id);
    return toDto(IncidentResponseDto, updated!);
  }

  @Post('resolve')
  @UseGuards(WorkspaceWriteGuard, IncidentOpenGuard)
  @ApiOperation({
    summary: 'Resolve incident',
    description: 'Manually resolves the incident and records duration. Requires write access.',
  })
  @ApiOkResponse({ type: IncidentResponseDto })
  async resolve(
    @Param('incidentId', ParseUUIDPipe) _incidentId: string,
    @CurrentIncident() incident: IncidentOrm,
    @CurrentUser() user: UserOrm,
    @CurrentWorkspace() workspace: WorkspaceOrm
  ) {
    await this.incidentService.resolveIncident(incident.id, incident.monitorId);

    const resolvedAt = new Date();
    const durationSeconds = Math.max(
      0,
      Math.round((resolvedAt.getTime() - incident.startedAt.getTime()) / 1000)
    );

    await this.incidentEventService.record({
      incidentId: incident.id,
      type: IncidentEventType.RESOLVED,
      actorId: user.id,
      message: `Resolved manually by ${user.email}`,
      metadata: { durationSeconds, manual: true },
    });

    await this.eventEmitter.emitAsync(INCIDENT_RESOLVED_EVENT, {
      workspaceId: workspace.id,
      incident: { ...incident, resolvedAt },
      monitor: incident.monitor,
      durationSeconds,
    } satisfies IncidentResolvedEvent);

    const updated = await this.incidentService.findById(incident.id);
    return toDto(IncidentResponseDto, updated!);
  }
}
