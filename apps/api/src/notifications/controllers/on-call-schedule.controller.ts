import {
  Body,
  Controller,
  Delete,
  Get,
  Param,
  ParseUUIDPipe,
  Patch,
  Post,
  UseGuards,
} from '@nestjs/common';
import { ApiOkResponse, ApiOperation, ApiParam, ApiTags } from '@nestjs/swagger';
import { OnCallScheduleOrm, WorkspaceOrm } from '@statter/database';
import { LicenseFeature } from '@statter/utils';
import { RequiresFeature } from '../../core/decorators/requires-feature.decorator';
import { FeatureGuard } from '../../core/guards/feature.guard';
import { Auth } from '../../auth/decorators/auth.decorator';
import { CurrentWorkspace } from '../../workspace/decorators/current-workspace.decorator';
import { WorkspaceExistsGuard } from '../../workspace/guards/workspace-exists.guard';
import { WorkspaceHeaderGuard } from '../../workspace/guards/workspace-header.guard';
import { WorkspaceMemberGuard } from '../../workspace/guards/workspace-member.guard';
import { WorkspaceWriteGuard } from '../../workspace/guards/workspace-write.guard';
import { CurrentOnCallSchedule } from '../decorators/current-on-call-schedule.decorator';
import {
  CreateOnCallScheduleDto,
  UpdateOnCallScheduleDto,
} from '../dto/request/on-call-schedule.dto';
import { OnCallScheduleExistsGuard } from '../guards/on-call-schedule-exists.guard';
import { ParticipantsAreMembersGuard } from '../guards/participants-are-members.guard';
import { OnCallScheduleService } from '../services/on-call-schedule.service';
import { getOnCallParticipant } from '../helpers/get-on-call';
import { SWAGGER_TAGS } from '../../core/swagger/swagger.tags';
import { SuccessResponseDto } from '../../core/swagger/success-response.dto';
import { ApiWorkspaceScoped } from '../../core/swagger/swagger.decorators';

/**
 * On-call rotations. Daily, weekly or follow-the-sun, with one-off overrides
 * for holidays.
 */
@ApiTags(SWAGGER_TAGS.NOTIFICATIONS)
@ApiWorkspaceScoped()
@Controller('on-call-schedules')
@UseGuards(WorkspaceHeaderGuard, WorkspaceExistsGuard, WorkspaceMemberGuard, FeatureGuard)
@RequiresFeature(LicenseFeature.ESCALATION_POLICIES)
@Auth()
export class OnCallScheduleController {
  constructor(private readonly onCallScheduleService: OnCallScheduleService) {}

  @Get()
  @ApiOperation({
    summary: 'List on-call schedules',
    description: 'On-call rotations defined in the workspace.',
  })
  @ApiOkResponse({ description: 'Array of on-call schedules.' })
  list(@CurrentWorkspace() workspace: WorkspaceOrm) {
    return this.onCallScheduleService.findAllByWorkspaceId(workspace.id);
  }

  @Post()
  @UseGuards(WorkspaceWriteGuard, ParticipantsAreMembersGuard)
  @ApiOperation({
    summary: 'Create an on-call schedule',
    description: 'Creates an on-call rotation. Requires write access.',
  })
  @ApiOkResponse({ description: 'The created on-call schedule.' })
  create(@CurrentWorkspace() workspace: WorkspaceOrm, @Body() dto: CreateOnCallScheduleDto) {
    return this.onCallScheduleService.create({
      workspaceId: workspace.id,
      name: dto.name,
      variant: dto.variant,
      timezone: dto.timezone ?? 'UTC',
      handoffTime: dto.handoffTime ?? '09:00',
      startsAt: dto.startsAt,
      participants: dto.participants,
      overrides: dto.overrides ?? [],
      enabled: dto.enabled ?? true,
    });
  }

  @Get(':scheduleId')
  @UseGuards(OnCallScheduleExistsGuard)
  @ApiParam({ name: 'scheduleId', format: 'uuid', description: 'On-call schedule id.' })
  @ApiOperation({ summary: 'Get an on-call schedule by id' })
  @ApiOkResponse({ description: 'The on-call schedule.' })
  getById(
    @Param('scheduleId', ParseUUIDPipe) _scheduleId: string,
    @CurrentOnCallSchedule() schedule: OnCallScheduleOrm
  ) {
    return schedule;
  }

  @Get(':scheduleId/current')
  @UseGuards(OnCallScheduleExistsGuard)
  @ApiParam({ name: 'scheduleId', format: 'uuid', description: 'On-call schedule id.' })
  @ApiOperation({
    summary: 'Current on-call participant',
    description: 'Resolves who is on call for the schedule right now.',
  })
  @ApiOkResponse({
    schema: {
      type: 'object',
      properties: { at: { type: 'string', format: 'date-time' }, participant: { nullable: true } },
    },
  })
  current(
    @Param('scheduleId', ParseUUIDPipe) _scheduleId: string,
    @CurrentOnCallSchedule() schedule: OnCallScheduleOrm
  ) {
    const participant = getOnCallParticipant(schedule, new Date());
    return { at: new Date().toISOString(), participant };
  }

  @Patch(':scheduleId')
  @UseGuards(WorkspaceWriteGuard, OnCallScheduleExistsGuard, ParticipantsAreMembersGuard)
  @ApiParam({ name: 'scheduleId', format: 'uuid', description: 'On-call schedule id.' })
  @ApiOperation({
    summary: 'Update an on-call schedule',
    description: 'Updates an on-call rotation. Requires write access.',
  })
  @ApiOkResponse({ description: 'The updated on-call schedule.' })
  update(
    @Param('scheduleId', ParseUUIDPipe) _scheduleId: string,
    @CurrentOnCallSchedule() schedule: OnCallScheduleOrm,
    @Body() dto: UpdateOnCallScheduleDto
  ) {
    return this.onCallScheduleService.updateById(schedule.id, dto);
  }

  @Delete(':scheduleId')
  @UseGuards(WorkspaceWriteGuard, OnCallScheduleExistsGuard)
  @ApiParam({ name: 'scheduleId', format: 'uuid', description: 'On-call schedule id.' })
  @ApiOperation({
    summary: 'Delete an on-call schedule',
    description: 'Deletes an on-call rotation. Requires write access.',
  })
  @ApiOkResponse({ type: SuccessResponseDto })
  async remove(
    @Param('scheduleId', ParseUUIDPipe) _scheduleId: string,
    @CurrentOnCallSchedule() schedule: OnCallScheduleOrm
  ) {
    await this.onCallScheduleService.deleteById(schedule.id);
    return { success: true };
  }
}
