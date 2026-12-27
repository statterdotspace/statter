import { All, Controller, HttpCode, Param, Post, UseGuards } from '@nestjs/common';
import { ApiOkResponse, ApiOperation, ApiParam, ApiTags } from '@nestjs/swagger';
import { CheckStatus, MonitorOrm } from '@statter/database';
import { DEFAULT_MONITOR_REGION, toDto } from '@statter/utils';
import { ApiKeyScope } from '@statter/database';
import { CheckService } from '../check/check.service';
import { CreateCheckResultDto } from '../check/dto/request/create-check-result.dto';
import { CurrentMonitor } from '../monitor/decorators/current-monitor.decorator';
import { ApiKeyAuth } from '../api-key/decorators/api-key-auth.decorator';
import { SWAGGER_TAGS } from '../core/swagger/swagger.tags';
import { HeartbeatService } from './heartbeat.service';
import { HeartbeatTokenGuard } from './guards/heartbeat-token.guard';
import { HeartbeatMonitorGuard } from './guards/heartbeat-monitor.guard';
import { HeartbeatPingResponseDto } from './dto/response/heartbeat-ping-response.dto';

/**
 * Inbound heartbeat pings — the push side of the product. A job pings on
 * success; a missed ping opens an incident via the overdue detector. Both the
 * public token routes and the API-key routes funnel into the exact pipeline a
 * failed poll check uses: a synthetic check result, ingested through
 * {@link CheckService}, which lets the existing listener open/resolve incidents.
 */
@ApiTags(SWAGGER_TAGS.HEARTBEATS)
@Controller('heartbeats')
export class HeartbeatController {
  constructor(
    private readonly heartbeatService: HeartbeatService,
    private readonly checkService: CheckService
  ) {}

  // ─── Public token routes (the token in the URL is the credential) ──────────

  @All(':token')
  @HttpCode(200)
  @UseGuards(HeartbeatTokenGuard)
  @ApiParam({ name: 'token', description: 'The secret ping token from the monitor.' })
  @ApiOperation({
    summary: 'Send a heartbeat ping',
    description:
      'Records a successful run: updates the last-ping time and resolves any open incident. Accepts any method (GET for simple curl/wget, POST for webhooks).',
  })
  @ApiOkResponse({ type: HeartbeatPingResponseDto })
  async ping(
    @Param('token') _token: string,
    @CurrentMonitor() monitor: MonitorOrm
  ): Promise<HeartbeatPingResponseDto> {
    return this.recordSuccess(monitor);
  }

  @Post(':token/fail')
  @HttpCode(200)
  @UseGuards(HeartbeatTokenGuard)
  @ApiParam({ name: 'token', description: 'The secret ping token from the monitor.' })
  @ApiOperation({
    summary: 'Report a heartbeat failure',
    description:
      'Marks the run as failed and opens an incident immediately, without waiting for the deadline — for a job that ran but errored.',
  })
  @ApiOkResponse({ type: HeartbeatPingResponseDto })
  async fail(
    @Param('token') _token: string,
    @CurrentMonitor() monitor: MonitorOrm
  ): Promise<HeartbeatPingResponseDto> {
    return this.recordFailure(monitor);
  }

  // ─── API-key routes (CLI pings without a token in the URL) ─────────────────

  @Post('monitors/:monitorId')
  @HttpCode(200)
  @ApiKeyAuth(ApiKeyScope.HEARTBEATS_WRITE)
  @UseGuards(HeartbeatMonitorGuard)
  @ApiParam({ name: 'monitorId', format: 'uuid', description: 'Heartbeat monitor id.' })
  @ApiOperation({
    summary: 'Send a heartbeat ping (API key)',
    description:
      'Same as the token ping, authenticated with a workspace API key carrying the heartbeats:write scope — so the token never has to travel in the URL.',
  })
  @ApiOkResponse({ type: HeartbeatPingResponseDto })
  async pingByMonitor(
    @Param('monitorId') _monitorId: string,
    @CurrentMonitor() monitor: MonitorOrm
  ): Promise<HeartbeatPingResponseDto> {
    return this.recordSuccess(monitor);
  }

  @Post('monitors/:monitorId/fail')
  @HttpCode(200)
  @ApiKeyAuth(ApiKeyScope.HEARTBEATS_WRITE)
  @UseGuards(HeartbeatMonitorGuard)
  @ApiParam({ name: 'monitorId', format: 'uuid', description: 'Heartbeat monitor id.' })
  @ApiOperation({
    summary: 'Report a heartbeat failure (API key)',
    description: 'API-key counterpart of the token failure route.',
  })
  @ApiOkResponse({ type: HeartbeatPingResponseDto })
  async failByMonitor(
    @Param('monitorId') _monitorId: string,
    @CurrentMonitor() monitor: MonitorOrm
  ): Promise<HeartbeatPingResponseDto> {
    return this.recordFailure(monitor);
  }

  /** Record a healthy ping: stamp last-ping and ingest an `up` check. */
  private async recordSuccess(monitor: MonitorOrm): Promise<HeartbeatPingResponseDto> {
    const now = new Date();
    await this.heartbeatService.touchLastPingAt(monitor.id, now);
    await this.ingest(monitor, CheckStatus.UP, now, null);
    return toDto(HeartbeatPingResponseDto, {
      ok: true,
      monitorId: monitor.id,
      receivedAt: now.toISOString(),
    });
  }

  /** Record an explicit failure: ingest a `down` check so an incident opens. */
  private async recordFailure(monitor: MonitorOrm): Promise<HeartbeatPingResponseDto> {
    const now = new Date();
    await this.ingest(
      monitor,
      CheckStatus.DOWN,
      now,
      `${monitor.name} reported a failed run`
    );
    return toDto(HeartbeatPingResponseDto, {
      ok: true,
      monitorId: monitor.id,
      receivedAt: now.toISOString(),
    });
  }

  /**
   * Feed a synthetic check into the standard ingest path. The CheckResultListener
   * then opens or resolves incidents using the monitor's thresholds (1/1 for a
   * heartbeat), so severity, escalation, notifications and status pages all fire
   * exactly as they do for a failed poll check.
   */
  private async ingest(
    monitor: MonitorOrm,
    status: CheckStatus,
    at: Date,
    errorMessage: string | null
  ): Promise<void> {
    const payload: CreateCheckResultDto = {
      monitorId: monitor.id,
      checkedAt: at.toISOString(),
      // A heartbeat is pushed, not polled: it is recorded against the first
      // region it is configured with, and never fans out.
      region: monitor.regions?.[0] ?? DEFAULT_MONITOR_REGION,
      status,
      statusCode: null,
      latencyMs: null,
      responseSizeBytes: null,
      errorMessage,
    };

    await this.checkService.ingestCheckResult(payload, monitor);
  }
}
