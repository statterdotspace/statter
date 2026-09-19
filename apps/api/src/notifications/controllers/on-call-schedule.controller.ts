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
import { OnCallScheduleOrm, WorkspaceOrm } from '@statter/database';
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

/**
 * On-call rotations. Daily, weekly or follow-the-sun, with one-off overrides
 * for holidays.
 */
@Controller('on-call-schedules')
@UseGuards(WorkspaceHeaderGuard, WorkspaceExistsGuard, WorkspaceMemberGuard)
@Auth()
export class OnCallScheduleController {
  constructor(private readonly onCallScheduleService: OnCallScheduleService) {}

  @Get()
  list(@CurrentWorkspace() workspace: WorkspaceOrm) {
    return this.onCallScheduleService.findAllByWorkspaceId(workspace.id);
  }

  @Post()
  @UseGuards(WorkspaceWriteGuard, ParticipantsAreMembersGuard)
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
  getById(
    @Param('scheduleId', ParseUUIDPipe) _scheduleId: string,
    @CurrentOnCallSchedule() schedule: OnCallScheduleOrm
  ) {
    return schedule;
  }

  @Get(':scheduleId/current')
  @UseGuards(OnCallScheduleExistsGuard)
  current(
    @Param('scheduleId', ParseUUIDPipe) _scheduleId: string,
    @CurrentOnCallSchedule() schedule: OnCallScheduleOrm
  ) {
    const participant = getOnCallParticipant(schedule, new Date());
    return { at: new Date().toISOString(), participant };
  }

  @Patch(':scheduleId')
  @UseGuards(WorkspaceWriteGuard, OnCallScheduleExistsGuard, ParticipantsAreMembersGuard)
  update(
    @Param('scheduleId', ParseUUIDPipe) _scheduleId: string,
    @CurrentOnCallSchedule() schedule: OnCallScheduleOrm,
    @Body() dto: UpdateOnCallScheduleDto
  ) {
    return this.onCallScheduleService.updateById(schedule.id, dto);
  }

  @Delete(':scheduleId')
  @UseGuards(WorkspaceWriteGuard, OnCallScheduleExistsGuard)
  async remove(
    @Param('scheduleId', ParseUUIDPipe) _scheduleId: string,
    @CurrentOnCallSchedule() schedule: OnCallScheduleOrm
  ) {
    await this.onCallScheduleService.deleteById(schedule.id);
    return { success: true };
  }
}
