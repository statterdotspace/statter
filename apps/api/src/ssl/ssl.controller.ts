import { Controller, Get, Param, ParseUUIDPipe, UseGuards } from '@nestjs/common';
import { ApiOkResponse, ApiOperation, ApiParam, ApiTags } from '@nestjs/swagger';
import { SslSnapshotOrm, WorkspaceOrm } from '@statter/database';
import { toDto } from '@statter/utils';
import { Auth } from '../auth/decorators/auth.decorator';
import { MonitorExistsGuard } from '../monitor/guards/monitor-exists.guard';
import { CurrentWorkspace } from '../workspace/decorators/current-workspace.decorator';
import { WorkspaceExistsGuard } from '../workspace/guards/workspace-exists.guard';
import { WorkspaceHeaderGuard } from '../workspace/guards/workspace-header.guard';
import { WorkspaceMemberGuard } from '../workspace/guards/workspace-member.guard';
import { CurrentSslSnapshot } from './decorators/current-ssl-snapshot.decorator';
import { SslSnapshotResponseDto } from './dto/response/ssl-snapshot-response.dto';
import { SslSnapshotExistsGuard } from './guards/ssl-snapshot-exists.guard';
import { SslSnapshotService } from './ssl-snapshot.service';
import { SWAGGER_TAGS } from '../core/swagger/swagger.tags';
import { ApiWorkspaceScoped } from '../core/swagger/swagger.decorators';

@ApiTags(SWAGGER_TAGS.SSL)
@ApiWorkspaceScoped()
@Controller('ssl')
@UseGuards(WorkspaceHeaderGuard, WorkspaceExistsGuard, WorkspaceMemberGuard)
@Auth()
export class SslController {
  constructor(private readonly sslSnapshotService: SslSnapshotService) {}

  /** Days remaining across every certificate in the workspace, soonest first. */
  @Get('watchlist')
  @ApiOperation({ summary: 'SSL watchlist', description: 'Days remaining across every certificate in the workspace, soonest first.' })
  @ApiOkResponse({ type: SslSnapshotResponseDto, isArray: true })
  async watchlist(@CurrentWorkspace() workspace: WorkspaceOrm) {
    const snapshots = await this.sslSnapshotService.findWatchlistByWorkspaceId(workspace.id);
    return snapshots.map((snapshot) => toDto(SslSnapshotResponseDto, snapshot));
  }

  @Get('monitors/:monitorId')
  @UseGuards(MonitorExistsGuard, SslSnapshotExistsGuard)
  @ApiParam({ name: 'monitorId', format: 'uuid', description: 'Monitor id.' })
  @ApiOperation({ summary: 'SSL snapshot for a monitor', description: 'Latest certificate snapshot for the monitor.' })
  @ApiOkResponse({ type: SslSnapshotResponseDto })
  getByMonitor(
    @Param('monitorId', ParseUUIDPipe) _monitorId: string,
    @CurrentSslSnapshot() snapshot: SslSnapshotOrm
  ) {
    return toDto(SslSnapshotResponseDto, snapshot);
  }
}
