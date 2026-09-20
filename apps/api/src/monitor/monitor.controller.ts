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
  UseGuards,
} from '@nestjs/common';
import {
  ApiCreatedResponse,
  ApiOkResponse,
  ApiOperation,
  ApiParam,
  ApiTags,
} from '@nestjs/swagger';
import { MonitorOrm, UserOrm, WorkspaceOrm } from '@statter/database';
import { toDto, toPaginatedDto } from '@statter/utils';
import { Auth } from '../auth/decorators/auth.decorator';
import { CurrentUser } from '../auth/decorators/current-user.decorator';
import { BodyProjectExistsGuard } from '../project/guards/body-project-exists.guard';
import { QueryProjectExistsGuard } from '../project/guards/query-project-exists.guard';
import { CurrentWorkspace } from '../workspace/decorators/current-workspace.decorator';
import { WorkspaceExistsGuard } from '../workspace/guards/workspace-exists.guard';
import { WorkspaceHeaderGuard } from '../workspace/guards/workspace-header.guard';
import { WorkspaceMemberGuard } from '../workspace/guards/workspace-member.guard';
import { WorkspaceWriteGuard } from '../workspace/guards/workspace-write.guard';
import { CreateMonitorDto } from './dto/request/create-monitor.dto';
import { ListMonitorsQueryDto } from './dto/request/list-monitors-query.dto';
import { UpdateMonitorDto } from './dto/request/update-monitor.dto';
import { MonitorResponseDto } from './dto/response/monitor-response.dto';
import { extractDomain } from './lib/extract-domain';
import { CurrentMonitor } from './decorators/current-monitor.decorator';
import { MonitorConfigGuard } from './guards/monitor-config.guard';
import { MonitorExistsGuard } from './guards/monitor-exists.guard';
import { MonitorIntervalGuard } from './guards/monitor-interval.guard';
import { MonitorLimitGuard } from './guards/monitor-limit.guard';
import { MonitorWriteGuard } from './guards/monitor-write.guard';
import { MonitorService } from './monitor.service';
import { SWAGGER_TAGS } from '../core/swagger/swagger.tags';
import { SuccessResponseDto } from '../core/swagger/success-response.dto';
import { ApiWorkspaceScoped } from '../core/swagger/swagger.decorators';
import { ApiPaginatedResponse } from '../core/swagger/api-paginated-response.decorator';

@ApiTags(SWAGGER_TAGS.MONITORS)
@ApiWorkspaceScoped()
@Controller('monitors')
@UseGuards(WorkspaceHeaderGuard, WorkspaceExistsGuard, WorkspaceMemberGuard)
@Auth()
export class MonitorController {
  constructor(private readonly monitorService: MonitorService) {}

  @Post()
  @UseGuards(
    WorkspaceWriteGuard,
    MonitorLimitGuard,
    MonitorIntervalGuard,
    BodyProjectExistsGuard,
    MonitorConfigGuard
  )
  @ApiOperation({ summary: 'Create a monitor', description: 'Creates a monitor in the given project. Requires write access and available plan quota.' })
  @ApiCreatedResponse({ type: MonitorResponseDto })
  async create(
    @CurrentWorkspace() workspace: WorkspaceOrm,
    @CurrentUser() user: UserOrm,
    @Body() dto: CreateMonitorDto
  ) {
    const monitor = await this.monitorService.createMonitor({
      workspaceId: workspace.id,
      projectId: dto.projectId,
      createdById: user.id,
      name: dto.name,
      description: dto.description,
      url: dto.url ?? null,
      domain: extractDomain(dto.url ?? null),
      type: dto.type,
      region: dto.region,
      intervalSeconds: dto.intervalSeconds,
      timeoutMs: dto.timeoutMs,
      expectedStatus: dto.expectedStatus ?? null,
      status: dto.status,
      sloTargetPct: dto.sloTargetPct,
      environment: dto.environment,
      tags: dto.tags ?? [],
      latencyBudget: dto.latencyBudget ?? null,
      config: dto.config ?? null,
    });

    return toDto(MonitorResponseDto, {
      ...monitor,
      lastCheck: null,
    });
  }

  @Get()
  @UseGuards(QueryProjectExistsGuard)
  @ApiOperation({ summary: 'List monitors', description: 'Returns monitors in the current workspace with their latest check and 30-day uptime, paginated.' })
  @ApiPaginatedResponse(MonitorResponseDto)
  async list(@CurrentWorkspace() workspace: WorkspaceOrm, @Query() query: ListMonitorsQueryDto) {
    const page = query.page ?? 1;
    const perPage = query.perPage ?? 10;

    const monitors = await this.monitorService.findManyByWorkspaceId(workspace.id, {
      page,
      perPage,
      projectId: query.projectId,
      search: query.search,
      sortBy: query.sortBy,
      sortOrder: query.sortOrder,
      status: query.status,
      type: query.type,
      region: query.region,
    });

    const monitorIds = monitors.data.map((monitor) => monitor.id);

    const [lastCheckByMonitorId, uptime30dByMonitorId] = await Promise.all([
      this.monitorService.findLatestChecksByMonitorIds(monitorIds),
      this.monitorService.getUptime30dBatch(monitorIds),
    ]);

    const data = monitors.data.map((monitor) => ({
      ...monitor,
      lastCheck: lastCheckByMonitorId.get(monitor.id) ?? null,
      uptime30dPct: uptime30dByMonitorId.get(monitor.id) ?? null,
    }));

    return toPaginatedDto(MonitorResponseDto, {
      data,
      meta: monitors.meta,
    });
  }

  @Get(':monitorId')
  @UseGuards(MonitorExistsGuard)
  @ApiParam({ name: 'monitorId', format: 'uuid', description: 'Monitor id.' })
  @ApiOperation({ summary: 'Get a monitor by id', description: 'Returns the monitor together with its latest check.' })
  @ApiOkResponse({ type: MonitorResponseDto })
  async getById(
    @Param('monitorId', ParseUUIDPipe) _monitorId: string,
    @CurrentMonitor() monitor: MonitorOrm
  ) {
    const latestCheck = await this.monitorService.findLatestCheckByMonitorId(monitor.id);

    return toDto(MonitorResponseDto, {
      ...monitor,
      lastCheck: latestCheck,
    });
  }

  @Patch(':monitorId')
  @UseGuards(MonitorExistsGuard, MonitorWriteGuard, MonitorIntervalGuard, MonitorConfigGuard)
  @ApiParam({ name: 'monitorId', format: 'uuid', description: 'Monitor id.' })
  @ApiOperation({ summary: 'Update a monitor', description: 'Updates monitor configuration. Requires write access.' })
  @ApiOkResponse({ type: MonitorResponseDto })
  async update(
    @Param('monitorId', ParseUUIDPipe) _monitorId: string,
    @CurrentMonitor() monitor: MonitorOrm,
    @Body() dto: UpdateMonitorDto
  ) {
    const patch: Partial<MonitorOrm> = { ...dto };
    // Keep the derived domain in sync whenever the URL changes.
    if (dto.url !== undefined) patch.domain = extractDomain(dto.url ?? null);
    // A new ceiling invalidates the streak counted against the old one.
    if (dto.latencyBudget !== undefined) patch.consecutiveLatencyBreaches = 0;
    const updated = await this.monitorService.updateMonitorById(monitor.id, patch);

    if (!updated) {
      throw new NotFoundException('Monitor not found');
    }

    const latestCheck = await this.monitorService.findLatestCheckByMonitorId(updated.id);

    return toDto(MonitorResponseDto, {
      ...updated,
      lastCheck: latestCheck,
    });
  }

  @Delete(':monitorId')
  @UseGuards(MonitorExistsGuard, MonitorWriteGuard)
  @ApiParam({ name: 'monitorId', format: 'uuid', description: 'Monitor id.' })
  @ApiOperation({ summary: 'Delete a monitor', description: 'Deletes the monitor. Requires write access.' })
  @ApiOkResponse({ type: SuccessResponseDto })
  async remove(
    @Param('monitorId', ParseUUIDPipe) _monitorId: string,
    @CurrentMonitor() monitor: MonitorOrm
  ) {
    await this.monitorService.deleteMonitorById(monitor.id);
    return { success: true };
  }
}
