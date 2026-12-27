import { Injectable, Logger } from '@nestjs/common';
import { Cron, CronExpression } from '@nestjs/schedule';
import { CheckStatus, MonitorOrm } from '@statter/database';
import { DEFAULT_MONITOR_REGION, HeartbeatConfig } from '@statter/utils';
import { CheckService } from '../check/check.service';
import { CreateCheckResultDto } from '../check/dto/request/create-check-result.dto';
import { HeartbeatService } from './heartbeat.service';
import { computeHeartbeatDeadline } from './lib/heartbeat-schedule';

/**
 * The dead man's switch. Every minute it looks for active heartbeat monitors
 * that have no open incident and whose deadline (last ping — or creation, for a
 * job that never ran — plus period/cron plus grace) has passed, and opens an
 * incident for each by feeding one `down` check into the CheckModule pipeline.
 *
 * This lives in the API rather than the scheduler on purpose: the whole
 * incident pipeline (ingest → listener → incidents, escalation, notifications,
 * status pages) runs in-process here, so a direct call reuses it exactly. The
 * scheduler has no access to those services and would need an extra HTTP
 * round-trip through the internal ingest endpoint to achieve the same thing.
 */
@Injectable()
export class HeartbeatOverdueRunner {
  private readonly logger = new Logger(HeartbeatOverdueRunner.name);
  private isRunning = false;

  /** Upper bound on monitors weighed per tick — keeps a huge workspace bounded. */
  private static readonly BATCH_SIZE = 500;

  constructor(
    private readonly heartbeatService: HeartbeatService,
    private readonly checkService: CheckService
  ) {}

  @Cron(CronExpression.EVERY_MINUTE, { name: 'heartbeat-overdue' })
  async handleTick(): Promise<void> {
    if (this.isRunning) return;
    this.isRunning = true;

    try {
      const now = new Date();
      const candidates = await this.heartbeatService.findOverdueCandidates(
        HeartbeatOverdueRunner.BATCH_SIZE
      );

      const overdue = candidates.filter((monitor) => this.isOverdue(monitor, now));

      for (const monitor of overdue) {
        await this.openOverdueIncident(monitor, now);
      }

      if (overdue.length > 0) {
        this.logger.log(`Heartbeat overdue tick: opened=${overdue.length}`);
      }
    } catch (error) {
      this.logger.error('Heartbeat overdue tick failed', error as Error);
    } finally {
      this.isRunning = false;
    }
  }

  private isOverdue(monitor: MonitorOrm, now: Date): boolean {
    const config = (monitor.config ?? null) as HeartbeatConfig | null;
    if (!config) return false;

    const deadline = computeHeartbeatDeadline({
      config,
      lastPingAt: monitor.lastPingAt ?? null,
      createdAt: monitor.createdAt,
    });

    return deadline !== null && now.getTime() > deadline.getTime();
  }

  private async openOverdueIncident(monitor: MonitorOrm, now: Date): Promise<void> {
    const payload: CreateCheckResultDto = {
      monitorId: monitor.id,
      checkedAt: now.toISOString(),
      // A heartbeat is pushed, not polled: it is recorded against the first
      // region it is configured with, and never fans out.
      region: monitor.regions?.[0] ?? DEFAULT_MONITOR_REGION,
      status: CheckStatus.DOWN,
      statusCode: null,
      latencyMs: null,
      responseSizeBytes: null,
      errorMessage: `${monitor.name} missed its expected heartbeat`,
    };

    await this.checkService.ingestCheckResult(payload, monitor);
  }
}
