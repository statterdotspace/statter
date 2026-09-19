import {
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
  StatusPageComponentOrm,
  StatusPageIncidentOrm,
  StatusPageIncidentStatus,
  StatusPageOrm,
  UserOrm,
} from '@statter/database';
import { toDto, toPaginatedDto } from '@statter/utils';
import { Auth } from '../auth/decorators/auth.decorator';
import { CurrentUser } from '../auth/decorators/current-user.decorator';
import { WorkspaceExistsGuard } from '../workspace/guards/workspace-exists.guard';
import { WorkspaceHeaderGuard } from '../workspace/guards/workspace-header.guard';
import { WorkspaceMemberGuard } from '../workspace/guards/workspace-member.guard';
import { WorkspaceWriteGuard } from '../workspace/guards/workspace-write.guard';
import { CurrentStatusPage } from './decorators/current-status-page.decorator';
import { CurrentStatusPageComponents } from './decorators/current-status-page-components.decorator';
import { CurrentStatusPageIncident } from './decorators/current-status-page-incident.decorator';
import {
  CreateStatusPageIncidentDto,
  CreateStatusPageIncidentUpdateDto,
  ListStatusPageIncidentsQueryDto,
  UpdateStatusPageIncidentDto,
} from './dto/request/incident.dto';
import { StatusPageIncidentResponseDto } from './dto/response/status-page-incident-response.dto';
import { BodyComponentsBelongToPageGuard } from './guards/body-components-belong-to-page.guard';
import { StatusPageExistsGuard } from './guards/status-page-exists.guard';
import { StatusPageIncidentExistsGuard } from './guards/status-page-incident-exists.guard';
import { StatusPageIncidentService } from './services/status-page-incident.service';
import { StatusPageNotifierService } from './services/status-page-notifier.service';

@Controller('status-pages/:statusPageId/incidents')
@UseGuards(WorkspaceHeaderGuard, WorkspaceExistsGuard, WorkspaceMemberGuard, StatusPageExistsGuard)
@Auth()
export class StatusPageIncidentController {
  constructor(
    private readonly incidentService: StatusPageIncidentService,
    private readonly notifier: StatusPageNotifierService
  ) {}

  @Get()
  async list(
    @Param('statusPageId', ParseUUIDPipe) _id: string,
    @CurrentStatusPage() statusPage: StatusPageOrm,
    @Query() query: ListStatusPageIncidentsQueryDto
  ) {
    const result = await this.incidentService.findManyByPageId(statusPage.id, query);

    return toPaginatedDto(StatusPageIncidentResponseDto, result);
  }

  @Get(':incidentId')
  @UseGuards(StatusPageIncidentExistsGuard)
  getById(
    @Param('statusPageId', ParseUUIDPipe) _pageId: string,
    @Param('incidentId', ParseUUIDPipe) _incidentId: string,
    @CurrentStatusPageIncident() incident: StatusPageIncidentOrm
  ) {
    return toDto(StatusPageIncidentResponseDto, incident);
  }

  /**
   * Opens an incident together with its first update — an incident without a
   * statement is not something customers can act on.
   */
  @Post()
  @UseGuards(WorkspaceWriteGuard, BodyComponentsBelongToPageGuard)
  async create(
    @Param('statusPageId', ParseUUIDPipe) _id: string,
    @CurrentStatusPage() statusPage: StatusPageOrm,
    @CurrentStatusPageComponents() components: StatusPageComponentOrm[],
    @CurrentUser() user: UserOrm,
    @Body() dto: CreateStatusPageIncidentDto
  ) {
    const status = dto.status ?? StatusPageIncidentStatus.INVESTIGATING;

    const created = await this.incidentService.create({
      statusPageId: statusPage.id,
      workspaceId: statusPage.workspaceId,
      createdById: user.id,
      sourceIncidentId: dto.sourceIncidentId ?? null,
      title: dto.title,
      status,
      impact: dto.impact,
      startedAt: dto.startedAt ?? new Date(),
      resolvedAt: status === StatusPageIncidentStatus.RESOLVED ? new Date() : null,
      components,
    });

    const update = await this.incidentService.createUpdate({
      incidentId: created.id,
      createdById: user.id,
      status,
      body: dto.body,
      notifySubscribers: dto.notifySubscribers ?? true,
    });

    const incident = await this.incidentService.findById(created.id);

    if (update.notifySubscribers) {
      await this.notifier.notifyIncidentUpdate(statusPage, incident!, update);
    }

    return toDto(StatusPageIncidentResponseDto, incident);
  }

  @Patch(':incidentId')
  @UseGuards(WorkspaceWriteGuard, StatusPageIncidentExistsGuard, BodyComponentsBelongToPageGuard)
  async update(
    @Param('statusPageId', ParseUUIDPipe) _pageId: string,
    @Param('incidentId', ParseUUIDPipe) _incidentId: string,
    @CurrentStatusPageIncident() incident: StatusPageIncidentOrm,
    @CurrentStatusPageComponents() components: StatusPageComponentOrm[],
    @Body() dto: UpdateStatusPageIncidentDto
  ) {
    // TypeORM's update ignores undefined columns, so unset fields pass through.
    await this.incidentService.updateById(incident.id, {
      title: dto.title,
      impact: dto.impact,
      startedAt: dto.startedAt,
    });

    if (dto.componentIds !== undefined) {
      await this.incidentService.setComponents(incident, components);
    }

    const updated = await this.incidentService.findById(incident.id);
    return toDto(StatusPageIncidentResponseDto, updated);
  }

  /**
   * Publishes the next stage. Moving to `resolved` closes the incident and
   * releases its components back to their monitors' own status.
   */
  @Post(':incidentId/updates')
  @UseGuards(WorkspaceWriteGuard, StatusPageIncidentExistsGuard)
  async addUpdate(
    @Param('statusPageId', ParseUUIDPipe) _pageId: string,
    @Param('incidentId', ParseUUIDPipe) _incidentId: string,
    @CurrentStatusPage() statusPage: StatusPageOrm,
    @CurrentStatusPageIncident() incident: StatusPageIncidentOrm,
    @CurrentUser() user: UserOrm,
    @Body() dto: CreateStatusPageIncidentUpdateDto
  ) {
    const isResolving = dto.status === StatusPageIncidentStatus.RESOLVED;

    await this.incidentService.updateById(incident.id, {
      status: dto.status,
      resolvedAt: isResolving ? (incident.resolvedAt ?? new Date()) : null,
    });

    const update = await this.incidentService.createUpdate({
      incidentId: incident.id,
      createdById: user.id,
      status: dto.status,
      body: dto.body,
      notifySubscribers: dto.notifySubscribers ?? true,
    });

    const refreshed = await this.incidentService.findById(incident.id);

    if (update.notifySubscribers) {
      await this.notifier.notifyIncidentUpdate(statusPage, refreshed!, update);
    }

    return toDto(StatusPageIncidentResponseDto, refreshed);
  }

  @Delete(':incidentId')
  @UseGuards(WorkspaceWriteGuard, StatusPageIncidentExistsGuard)
  async remove(
    @Param('statusPageId', ParseUUIDPipe) _pageId: string,
    @Param('incidentId', ParseUUIDPipe) _incidentId: string,
    @CurrentStatusPageIncident() incident: StatusPageIncidentOrm
  ) {
    await this.incidentService.deleteById(incident.id);
    return { success: true };
  }
}
