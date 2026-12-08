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
import {
  ApiCreatedResponse,
  ApiOkResponse,
  ApiOperation,
  ApiParam,
  ApiTags,
} from '@nestjs/swagger';
import { ConfigService } from '@nestjs/config';
import { EventEmitter2 } from '@nestjs/event-emitter';
import { MonitorOrm, MonitorRegion, MonitorType, UserOrm, WorkspaceOrm } from '@statter/database';
import {
  isDatabaseMonitorType,
  redactDatabaseConfig,
  resolveRequiredRegionConfirmations,
  toDto,
  toPaginatedDto,
} from '@statter/utils';
import type { Request } from 'express';
import { Auth } from '../auth/decorators/auth.decorator';
import { CurrentUser } from '../auth/decorators/current-user.decorator';
import { AuditLogAction } from '../audit-log/constants/audit-log-actions.constant';
import { AUDIT_RECORD_EVENT } from '../audit-log/events/audit-record.event';
import { buildAuditEvent } from '../audit-log/helpers/build-audit-event';
import { CurrentWorkspace } from '../workspace/decorators/current-workspace.decorator';
import { WorkspaceExistsGuard } from '../workspace/guards/workspace-exists.guard';
import { WorkspaceHeaderGuard } from '../workspace/guards/workspace-header.guard';
import { WorkspaceMemberGuard } from '../workspace/guards/workspace-member.guard';
import { WorkspaceWriteGuard } from '../workspace/guards/workspace-write.guard';
import { TagService } from '../tag/tag.service';
import { CreateMonitorDto } from './dto/request/create-monitor.dto';
import { ListMonitorsQueryDto } from './dto/request/list-monitors-query.dto';
import { UpdateMonitorDto } from './dto/request/update-monitor.dto';
import { MonitorResponseDto } from './dto/response/monitor-response.dto';
import { MonitorRegionCapabilitiesResponseDto } from './dto/response/monitor-region-capabilities-response.dto';
import { MonitorRegionsResponseDto } from './dto/response/monitor-regions-response.dto';
import { getMultiRegionCapabilities } from '../billing/helpers/get-multi-region-capabilities';
import { getWorkspacePlan } from '../workspace/helpers/workspace-entitlement';
import { extractDomain } from './lib/extract-domain';
import { sealDatabasePassword } from './lib/seal-database-password';
import { CurrentMonitor } from './decorators/current-monitor.decorator';
import { MonitorConfigGuard } from './guards/monitor-config.guard';
import { MonitorExistsGuard } from './guards/monitor-exists.guard';
import { MonitorHeartbeatPlanGuard } from './guards/monitor-heartbeat-plan.guard';
import { MonitorIntervalGuard } from './guards/monitor-interval.guard';
import { MonitorLimitGuard } from './guards/monitor-limit.guard';
import { MonitorParentGuard } from './guards/monitor-parent.guard';
import { MonitorRegionPlanGuard } from './guards/monitor-region-plan.guard';
import { MonitorWriteGuard } from './guards/monitor-write.guard';
import { MonitorService } from './monitor.service';
import { MonitorRegionStateService } from './monitor-region-state.service';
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
  constructor(
    private readonly monitorService: MonitorService,
    private readonly monitorRegionStateService: MonitorRegionStateService,
    private readonly tagService: TagService,
    private readonly eventEmitter: EventEmitter2,
    private readonly configService: ConfigService
  ) {}

  @Post()
  @UseGuards(
    WorkspaceWriteGuard,
    MonitorLimitGuard,
    MonitorHeartbeatPlanGuard,
    MonitorRegionPlanGuard,
    MonitorIntervalGuard,
    MonitorConfigGuard,
    MonitorParentGuard
  )
  @ApiOperation({
    summary: 'Create a monitor',
    description:
      'Creates a monitor in the current workspace. Requires write access and available plan quota.',
  })
  @ApiCreatedResponse({ type: MonitorResponseDto })
  async create(
    @CurrentWorkspace() workspace: WorkspaceOrm,
    @CurrentUser() user: UserOrm,
    @Body() dto: CreateMonitorDto,
    @Req() request: Request
  ) {
    const isHeartbeat = dto.type === MonitorType.HEARTBEAT;
    const pingToken = isHeartbeat
      ? ((dto.config as { pingToken?: string } | null)?.pingToken ?? null)
      : null;

    const monitor = await this.monitorService.createMonitor({
      workspaceId: workspace.id,
      createdById: user.id,
      name: dto.name,
      description: dto.description,
      url: isHeartbeat ? null : (dto.url ?? null),
      domain: isHeartbeat ? null : extractDomain(dto.url ?? null),
      type: dto.type,
      regions: [...new Set(dto.regions)],
      intervalSeconds: dto.intervalSeconds,
      failureThreshold: isHeartbeat ? 1 : dto.failureThreshold,
      recoveryThreshold: isHeartbeat ? 1 : dto.recoveryThreshold,
      timeoutMs: dto.timeoutMs,
      expectedStatus: isHeartbeat ? null : (dto.expectedStatus ?? null),
      status: dto.status,
      sloTargetPct: dto.sloTargetPct,
      environment: dto.environment,
      parentId: dto.parentId ?? null,
      latencyBudget: isHeartbeat ? null : (dto.latencyBudget ?? null),
      config: sealDatabasePassword(dto.type, dto.config ?? null, null, this.secretsKey()),
      pingToken,
    });

    const tags = await this.syncTags(workspace.id, monitor.id, dto.tags);

    this.eventEmitter.emit(
      AUDIT_RECORD_EVENT,
      buildAuditEvent(request, {
        workspaceId: workspace.id,
        userId: user.id,
        userEmail: user.email,
        action: AuditLogAction.MONITOR_CREATED,
        targetType: 'monitor',
        targetId: monitor.id,
        targetLabel: monitor.name,
      })
    );

    return toDto(MonitorResponseDto, {
      ...monitor,
      tags,
      lastCheck: null,
    });
  }

  /**
   * What this workspace's plan allows for regions. The dashboard renders the
   * locked multi-select from this rather than duplicating the matrix.
   */
  @Get('regions/capabilities')
  @ApiOperation({
    summary: 'Monitor region capabilities',
    description:
      'How many regions one monitor may be checked from on the current plan, the regions available, and the workspace confirmation policy.',
  })
  @ApiOkResponse({ type: MonitorRegionCapabilitiesResponseDto })
  getRegionCapabilities(@CurrentWorkspace() workspace: WorkspaceOrm) {
    const { maxRegions } = getMultiRegionCapabilities(getWorkspacePlan(workspace));

    return toDto(MonitorRegionCapabilitiesResponseDto, {
      maxRegions,
      availableRegions: Object.values(MonitorRegion),
      requiredRegionConfirmations: workspace.alertingSettings?.requiredRegionConfirmations ?? null,
    });
  }

  @Get()
  @ApiOperation({
    summary: 'List monitors',
    description:
      'Returns monitors in the current workspace with their latest check and 30-day uptime, paginated.',
  })
  @ApiPaginatedResponse(MonitorResponseDto)
  async list(@CurrentWorkspace() workspace: WorkspaceOrm, @Query() query: ListMonitorsQueryDto) {
    const page = query.page ?? 1;
    const perPage = query.perPage ?? 10;

    const monitors = await this.monitorService.findManyByWorkspaceId(workspace.id, {
      page,
      perPage,
      tagId: query.tagId,
      search: query.search,
      sortBy: query.sortBy,
      sortOrder: query.sortOrder,
      status: query.status,
      type: query.type,
      region: query.region,
    });

    const monitorIds = monitors.data.map((monitor) => monitor.id);

    const [lastCheckByMonitorId, uptime30dByMonitorId, tagsByMonitorId] = await Promise.all([
      this.monitorService.findLatestChecksByMonitorIds(monitorIds),
      this.monitorService.getUptime30dBatch(monitorIds),
      this.tagService.findTagsByMonitorIds(monitorIds),
    ]);

    const data = monitors.data.map((monitor) => ({
      ...monitor,
      tags: (tagsByMonitorId.get(monitor.id) ?? []).map((tag) => tag.name),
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
  @ApiOperation({
    summary: 'Get a monitor by id',
    description: 'Returns the monitor together with its latest check.',
  })
  @ApiOkResponse({ type: MonitorResponseDto })
  async getById(
    @Param('monitorId', ParseUUIDPipe) _monitorId: string,
    @CurrentMonitor() monitor: MonitorOrm
  ) {
    const [latestCheck, tags] = await Promise.all([
      this.monitorService.findLatestCheckByMonitorId(monitor.id),
      this.tagService.findNamesByMonitorId(monitor.id),
    ]);

    return toDto(MonitorResponseDto, {
      ...monitor,
      tags,
      lastCheck: latestCheck,
    });
  }

  /**
   * What each region currently thinks of this monitor — which locations see it
   * up, which are voting down, and how many votes an incident needs.
   */
  @Get(':monitorId/regions')
  @UseGuards(MonitorExistsGuard)
  @ApiParam({ name: 'monitorId', format: 'uuid', description: 'Monitor id.' })
  @ApiOperation({
    summary: 'Per-region state',
    description:
      'The streak each region keeps for this monitor, plus how many regions must agree before an incident opens.',
  })
  @ApiOkResponse({ type: MonitorRegionsResponseDto })
  async getRegionStates(
    @Param('monitorId', ParseUUIDPipe) _monitorId: string,
    @CurrentWorkspace() workspace: WorkspaceOrm,
    @CurrentMonitor() monitor: MonitorOrm
  ) {
    const regions = [...new Set(monitor.regions ?? [])];
    const stored = await this.monitorRegionStateService.findByMonitorId(monitor.id);
    const byRegion = new Map(stored.map((state) => [state.region, state]));

    // A region that has not reported yet still belongs in the list, as unknown.
    const states = regions.map((region) => {
      const state = byRegion.get(region);

      return {
        region,
        lastStatus: state?.lastStatus ?? null,
        lastCheckedAt: state?.lastCheckedAt ?? null,
        lastLatencyMs: state?.lastLatencyMs ?? null,
        consecutiveFailures: state?.consecutiveFailures ?? 0,
        consecutiveSuccesses: state?.consecutiveSuccesses ?? 0,
        isDown: state?.isDown ?? false,
        firstFailureAt: state?.firstFailureAt ?? null,
      };
    });

    return toDto(MonitorRegionsResponseDto, {
      states,
      requiredConfirmations: resolveRequiredRegionConfirmations(
        workspace.alertingSettings?.requiredRegionConfirmations ?? null,
        regions.length
      ),
      downCount: states.filter((state) => state.isDown).length,
    });
  }

  @Patch(':monitorId')
  @UseGuards(
    MonitorExistsGuard,
    MonitorWriteGuard,
    MonitorHeartbeatPlanGuard,
    MonitorRegionPlanGuard,
    MonitorIntervalGuard,
    MonitorConfigGuard,
    MonitorParentGuard
  )
  @ApiParam({ name: 'monitorId', format: 'uuid', description: 'Monitor id.' })
  @ApiOperation({
    summary: 'Update a monitor',
    description: 'Updates monitor configuration. Requires write access.',
  })
  @ApiOkResponse({ type: MonitorResponseDto })
  async update(
    @Param('monitorId', ParseUUIDPipe) _monitorId: string,
    @CurrentWorkspace() workspace: WorkspaceOrm,
    @CurrentUser() user: UserOrm,
    @CurrentMonitor() monitor: MonitorOrm,
    @Body() dto: UpdateMonitorDto,
    @Req() request: Request
  ) {
    const { tags: tagNames, ...rest } = dto;
    const patch: Partial<MonitorOrm> = { ...rest };
    // Keep the derived domain in sync whenever the URL changes.
    if (dto.url !== undefined) patch.domain = extractDomain(dto.url ?? null);
    // Mirror the ping token into its searchable column whenever a heartbeat's
    // config is (re)written — including a monitor converted to the heartbeat type.
    const effectiveType = dto.type ?? monitor.type;
    if (effectiveType === MonitorType.HEARTBEAT && dto.config !== undefined) {
      patch.pingToken = (dto.config as { pingToken?: string } | null)?.pingToken ?? null;
    }
    if (dto.config !== undefined) {
      patch.config = sealDatabasePassword(
        effectiveType,
        dto.config ?? null,
        monitor,
        this.secretsKey()
      );
    }
    // A new ceiling invalidates the streak counted against the old one.
    if (dto.latencyBudget !== undefined) patch.consecutiveLatencyBreaches = 0;
    // Dropping a region drops its vote with it, so an incident can never be
    // held open by a location the monitor is no longer checked from.
    if (dto.regions !== undefined) {
      patch.regions = [...new Set(dto.regions)];
    }

    const updated = await this.monitorService.updateMonitorById(monitor.id, patch);

    if (!updated) {
      throw new NotFoundException('Monitor not found');
    }

    if (dto.regions !== undefined) {
      await this.monitorRegionStateService.deleteRegionsNotIn(updated.id, updated.regions ?? []);
    }

    const tags =
      tagNames !== undefined
        ? await this.syncTags(workspace.id, updated.id, tagNames)
        : await this.tagService.findNamesByMonitorId(updated.id);

    const latestCheck = await this.monitorService.findLatestCheckByMonitorId(updated.id);

    this.eventEmitter.emit(
      AUDIT_RECORD_EVENT,
      buildAuditEvent(request, {
        workspaceId: workspace.id,
        userId: user.id,
        userEmail: user.email,
        action: AuditLogAction.MONITOR_UPDATED,
        targetType: 'monitor',
        targetId: updated.id,
        targetLabel: updated.name,
        metadata: {
          after:
            dto.config !== undefined && isDatabaseMonitorType(effectiveType)
              ? { ...dto, config: redactDatabaseConfig(patch.config) }
              : dto,
        },
      })
    );

    return toDto(MonitorResponseDto, {
      ...updated,
      tags,
      lastCheck: latestCheck,
    });
  }

  @Delete(':monitorId')
  @UseGuards(MonitorExistsGuard, MonitorWriteGuard)
  @ApiParam({ name: 'monitorId', format: 'uuid', description: 'Monitor id.' })
  @ApiOperation({
    summary: 'Delete a monitor',
    description: 'Deletes the monitor. Requires write access.',
  })
  @ApiOkResponse({ type: SuccessResponseDto })
  async remove(
    @Param('monitorId', ParseUUIDPipe) _monitorId: string,
    @CurrentWorkspace() workspace: WorkspaceOrm,
    @CurrentUser() user: UserOrm,
    @CurrentMonitor() monitor: MonitorOrm,
    @Req() request: Request
  ) {
    await this.monitorService.deleteMonitorById(monitor.id);

    this.eventEmitter.emit(
      AUDIT_RECORD_EVENT,
      buildAuditEvent(request, {
        workspaceId: workspace.id,
        userId: user.id,
        userEmail: user.email,
        action: AuditLogAction.MONITOR_DELETED,
        targetType: 'monitor',
        targetId: monitor.id,
        targetLabel: monitor.name,
      })
    );

    return { success: true };
  }

  private secretsKey(): string | undefined {
    return this.configService.get<string>('monitorSecrets.key');
  }

  /**
   * Resolve tag names to workspace tags (creating any that are new) and set
   * them as the monitor's exact tag set. Returns the resolved names.
   */
  private async syncTags(
    workspaceId: string,
    monitorId: string,
    names: string[] | undefined
  ): Promise<string[]> {
    const tags = await this.tagService.upsertManyByName(workspaceId, names ?? []);
    await this.tagService.setMonitorTags(
      monitorId,
      tags.map((tag) => tag.id)
    );
    return tags.map((tag) => tag.name);
  }
}
