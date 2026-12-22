import {
  BadRequestException,
  Body,
  Controller,
  Delete,
  Get,
  Param,
  ParseUUIDPipe,
  Patch,
  Post,
  Query,
  UseGuards,
} from '@nestjs/common';
import {
  ApiCreatedResponse,
  ApiOkResponse,
  ApiOperation,
  ApiParam,
  ApiTags,
} from '@nestjs/swagger';
import { EventEmitter2 } from '@nestjs/event-emitter';
import { MaintenanceWindowOrm, UserOrm, WorkspaceOrm } from '@statter/database';
import { toDto, toPaginatedDto } from '@statter/utils';
import {
  MAINTENANCE_WINDOW_SCHEDULED_EVENT,
  MaintenanceWindowScheduledEvent,
} from './events/maintenance-window-scheduled.event';
import { Auth } from '../auth/decorators/auth.decorator';
import { CurrentUser } from '../auth/decorators/current-user.decorator';
import { CurrentWorkspace } from '../workspace/decorators/current-workspace.decorator';
import { WorkspaceExistsGuard } from '../workspace/guards/workspace-exists.guard';
import { WorkspaceHeaderGuard } from '../workspace/guards/workspace-header.guard';
import { WorkspaceMemberGuard } from '../workspace/guards/workspace-member.guard';
import { WorkspaceWriteGuard } from '../workspace/guards/workspace-write.guard';
import { CurrentMaintenanceWindow } from './decorators/current-maintenance-window.decorator';
import { CreateMaintenanceWindowDto } from './dto/request/create-maintenance-window.dto';
import { ListMaintenanceWindowsQueryDto } from './dto/request/list-maintenance-windows-query.dto';
import { UpdateMaintenanceWindowDto } from './dto/request/update-maintenance-window.dto';
import { MaintenanceWindowResponseDto } from './dto/response/maintenance-window-response.dto';
import { BodyMonitorExistsGuard } from './guards/body-monitor-exists.guard';
import { MaintenanceWindowExistsGuard } from './guards/maintenance-window-exists.guard';
import { MaintenanceWindowService } from './maintenance-window.service';
import { SWAGGER_TAGS } from '../core/swagger/swagger.tags';
import { SuccessResponseDto } from '../core/swagger/success-response.dto';
import { ApiWorkspaceScoped } from '../core/swagger/swagger.decorators';
import { ApiPaginatedResponse } from '../core/swagger/api-paginated-response.decorator';

/** Recurrence-related fields shared by the create and update DTOs. */
interface RecurrenceInput {
  endsAt?: Date | null;
  startTime?: string | null;
  endTime?: string | null;
  timezone?: string | null;
  recurrenceInterval?: number;
  recurrenceWeekdays?: number[] | null;
  recurrenceMonthDay?: number | null;
}

@ApiTags(SWAGGER_TAGS.MAINTENANCE_WINDOWS)
@ApiWorkspaceScoped()
@Controller('maintenance-windows')
@UseGuards(WorkspaceHeaderGuard, WorkspaceExistsGuard, WorkspaceMemberGuard)
@Auth()
export class MaintenanceWindowController {
  constructor(
    private readonly service: MaintenanceWindowService,
    private readonly eventEmitter: EventEmitter2
  ) {}

  @Post()
  @UseGuards(WorkspaceWriteGuard, BodyMonitorExistsGuard)
  @ApiOperation({
    summary: 'Create a maintenance window',
    description: 'Schedules a one-off or recurring maintenance window. Requires write access.',
  })
  @ApiCreatedResponse({ type: MaintenanceWindowResponseDto })
  async create(
    @CurrentWorkspace() workspace: WorkspaceOrm,
    @CurrentUser() user: UserOrm,
    @Body() dto: CreateMaintenanceWindowDto
  ) {
    const recurrence = dto.recurrence ?? 'once';
    const recurrenceFields = this.buildRecurrenceFields(recurrence, dto);

    const created = await this.service.create({
      workspaceId: workspace.id,
      monitorId: dto.monitorId ?? null,
      createdById: user.id,
      name: dto.name,
      description: dto.description,
      startsAt: dto.startsAt,
      endsAt: dto.endsAt ?? null,
      recurrence,
      publishToStatusPages: dto.publishToStatusPages ?? true,
      ...recurrenceFields,
    });

    this.eventEmitter.emit(MAINTENANCE_WINDOW_SCHEDULED_EVENT, {
      workspaceId: workspace.id,
      window: created,
    } satisfies MaintenanceWindowScheduledEvent);

    return toDto(MaintenanceWindowResponseDto, created);
  }

  /**
   * Validates the recurrence-specific fields for the chosen rule and returns the
   * ORM columns to persist, blanking the fields that don't apply to it.
   */
  private buildRecurrenceFields(recurrence: 'once' | 'weekly' | 'monthly', dto: RecurrenceInput) {
    if (recurrence === 'once') {
      if (!dto.endsAt) throw new BadRequestException('endsAt is required for one-off windows');
      return {
        recurrenceInterval: 1,
        recurrenceWeekdays: null,
        recurrenceMonthDay: null,
        startTime: null,
        endTime: null,
        timezone: null,
      };
    }

    if (!dto.startTime || !dto.endTime) {
      throw new BadRequestException('startTime and endTime are required for recurring windows');
    }
    if (dto.endTime <= dto.startTime) {
      throw new BadRequestException('endTime must be after startTime');
    }
    if (!dto.timezone) {
      throw new BadRequestException('timezone is required for recurring windows');
    }

    if (
      recurrence === 'weekly' &&
      (!dto.recurrenceWeekdays || dto.recurrenceWeekdays.length === 0)
    ) {
      throw new BadRequestException('recurrenceWeekdays is required for weekly windows');
    }
    if (recurrence === 'monthly' && dto.recurrenceMonthDay == null) {
      throw new BadRequestException('recurrenceMonthDay is required for monthly windows');
    }

    return {
      recurrenceInterval: dto.recurrenceInterval ?? 1,
      recurrenceWeekdays: recurrence === 'weekly' ? (dto.recurrenceWeekdays ?? null) : null,
      recurrenceMonthDay: recurrence === 'monthly' ? (dto.recurrenceMonthDay ?? null) : null,
      startTime: dto.startTime,
      endTime: dto.endTime,
      timezone: dto.timezone,
    };
  }

  @Get()
  @ApiOperation({
    summary: 'List maintenance windows',
    description:
      'Paginated maintenance windows for the workspace, filterable by monitor and status.',
  })
  @ApiPaginatedResponse(MaintenanceWindowResponseDto)
  async list(
    @CurrentWorkspace() workspace: WorkspaceOrm,
    @Query() query: ListMaintenanceWindowsQueryDto
  ) {
    const { page, perPage, filter, monitorId, startsFrom, startsTo, sortBy, sortOrder } = query;

    const result = await this.service.findManyByWorkspaceId(workspace.id, {
      page,
      perPage,
      monitorId,
      filter,
      startsFrom,
      startsTo,
      sortBy,
      sortOrder,
    });

    return toPaginatedDto(MaintenanceWindowResponseDto, result);
  }

  @Get(':id')
  @UseGuards(MaintenanceWindowExistsGuard)
  @ApiParam({ name: 'id', format: 'uuid', description: 'Maintenance window id.' })
  @ApiOperation({ summary: 'Get a maintenance window by id' })
  @ApiOkResponse({ type: MaintenanceWindowResponseDto })
  getById(
    @Param('id', ParseUUIDPipe) _id: string,
    @CurrentMaintenanceWindow() window: MaintenanceWindowOrm
  ) {
    return toDto(MaintenanceWindowResponseDto, window);
  }

  @Patch(':id')
  @UseGuards(WorkspaceWriteGuard, MaintenanceWindowExistsGuard, BodyMonitorExistsGuard)
  @ApiParam({ name: 'id', format: 'uuid', description: 'Maintenance window id.' })
  @ApiOperation({
    summary: 'Update a maintenance window',
    description:
      'Updates fields and, when the schedule changes, re-normalises the recurrence rule. Requires write access.',
  })
  @ApiOkResponse({ type: MaintenanceWindowResponseDto })
  async update(
    @Param('id', ParseUUIDPipe) _id: string,
    @CurrentMaintenanceWindow() window: MaintenanceWindowOrm,
    @Body() dto: UpdateMaintenanceWindowDto
  ) {
    const patch: Partial<MaintenanceWindowOrm> = {};

    if (dto.name !== undefined) patch.name = dto.name;
    if (dto.description !== undefined) patch.description = dto.description ?? null;
    if (dto.monitorId !== undefined) patch.monitorId = dto.monitorId ?? null;
    if (dto.publishToStatusPages !== undefined) {
      patch.publishToStatusPages = dto.publishToStatusPages;
    }

    // Editing the schedule replaces the whole recurrence rule, so we re-normalise
    // (and clear the fields that don't apply to the new rule) exactly like create.
    if (dto.recurrence !== undefined) {
      if (!dto.startsAt) {
        throw new BadRequestException('startsAt is required when changing the schedule');
      }
      patch.recurrence = dto.recurrence;
      patch.startsAt = dto.startsAt;
      patch.endsAt = dto.endsAt ?? null;
      Object.assign(patch, this.buildRecurrenceFields(dto.recurrence, dto));
    }

    const updated = await this.service.updateById(window.id, patch);
    return toDto(MaintenanceWindowResponseDto, updated);
  }

  @Delete(':id')
  @UseGuards(WorkspaceWriteGuard, MaintenanceWindowExistsGuard)
  @ApiParam({ name: 'id', format: 'uuid', description: 'Maintenance window id.' })
  @ApiOperation({
    summary: 'Delete a maintenance window',
    description: 'Deletes the maintenance window. Requires write access.',
  })
  @ApiOkResponse({ type: SuccessResponseDto })
  async remove(
    @Param('id', ParseUUIDPipe) _id: string,
    @CurrentMaintenanceWindow() window: MaintenanceWindowOrm
  ) {
    await this.service.deleteById(window.id);
    return { success: true };
  }
}
