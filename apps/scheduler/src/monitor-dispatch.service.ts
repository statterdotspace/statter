import { Injectable, Logger } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { InjectRepository } from '@nestjs/typeorm';
import { MonitorOrm, MonitorStatus, MonitorType } from '@statter/database';
import { Cron, CronExpression } from '@nestjs/schedule';
import { Repository } from 'typeorm';
import { CheckDispatchService } from './check-dispatch.service';
import { groupJobsByRegion, toDueMonitors } from './lib/check-job';

/** Prefix for this job's logs: `[DISPATCH]: …`. */
const LOG = '[DISPATCH]';

/** Monitors per batch — a page size, not a cap on what a tick may serve. */
const DISPATCH_BATCH_SIZE = 200;

/** A tick must finish before the next minute; the rest waits for that tick. */
const TICK_BUDGET_MS = 50_000;

@Injectable()
export class MonitorDispatchService {
  private readonly logger = new Logger(MonitorDispatchService.name);
  private isDispatching = false;

  constructor(
    @InjectRepository(MonitorOrm)
    private readonly monitorRepo: Repository<MonitorOrm>,
    private readonly checkDispatchService: CheckDispatchService,
    private readonly configService: ConfigService
  ) {}

  @Cron(CronExpression.EVERY_MINUTE, {
    name: 'monitor-dispatch',
  })
  async handleCronTick(): Promise<void> {
    await this.dispatchDueMonitors();
  }

  /**
   * Queues a check for every monitor whose interval has elapsed, in batches
   * until none is due — a cap per tick would stretch the intervals themselves.
   */
  private async dispatchDueMonitors(): Promise<void> {
    if (this.isDispatching) {
      this.logger.debug(`${LOG}: tick skipped (previous still running)`);
      return;
    }

    this.isDispatching = true;
    this.logger.debug(`${LOG}: tick started`);
    const startedAt = Date.now();
    const tickStart = new Date(startedAt).toISOString();
    const batchSize = DISPATCH_BATCH_SIZE;

    let monitors = 0;
    let acceptedJobs = 0;
    let rejectedJobs = 0;
    let droppedJobs = 0;
    let skippedWithoutRegions = 0;
    let ranOutOfTime = false;

    try {
      while (true) {
        if (Date.now() - startedAt >= TICK_BUDGET_MS) {
          ranOutOfTime = true;
          break;
        }

        const dueMonitors = await this.monitorRepo
          .createQueryBuilder('monitor')
          .where('monitor.status = :status', { status: MonitorStatus.ACTIVE })
          // Heartbeat monitors are push-based; the API's overdue detector pages on them.
          .andWhere('monitor.type != :heartbeat', { heartbeat: MonitorType.HEARTBEAT })
          // Due as of the tick's start, not NOW(): a fast monitor stamped early
          // in a long tick must not come back due inside that same tick.
          .andWhere(
            `EXTRACT(EPOCH FROM (CAST(:tickStart AS timestamptz) - COALESCE(monitor.last_queued_at, monitor.last_check_at, monitor.created_at))) >= monitor.interval_seconds`,
            { tickStart }
          )
          .orderBy('monitor.last_queued_at', 'ASC', 'NULLS FIRST')
          .limit(batchSize)
          .getMany();

        if (!dueMonitors.length) break;

        const jobsByMonitor = toDueMonitors(dueMonitors);
        const dispatchable = jobsByMonitor.filter((entry) => entry.regions.length > 0);
        const queuedAt = new Date();

        skippedWithoutRegions += jobsByMonitor.length - dispatchable.length;

        const jobsByRegion = groupJobsByRegion(
          dispatchable,
          queuedAt,
          this.configService.get<string>('monitorSecrets.key')
        );

        const results = await Promise.all(
          [...jobsByRegion].map(([region, jobs]) =>
            this.checkDispatchService.dispatchRegion(region, jobs)
          )
        );

        for (const result of results) {
          acceptedJobs += result.accepted;
          rejectedJobs += result.rejected;
          droppedJobs += result.dropped;
        }

        // Once per monitor, not per job. Region-less and unreachable ones are
        // stamped too, or the loop would refetch them inside the same tick.
        await this.monitorRepo
          .createQueryBuilder()
          .update()
          .set({ lastQueuedAt: () => "DATE_TRUNC('second', NOW())" })
          .whereInIds(jobsByMonitor.map(({ monitor }) => monitor.id))
          .execute();

        monitors += dispatchable.length;

        // A short batch means everything due has been served.
        if (dueMonitors.length < batchSize) break;
      }

      if (skippedWithoutRegions > 0) {
        this.logger.warn(
          `${LOG}: ${skippedWithoutRegions} due monitor(s) have no regions configured and were skipped`
        );
      }

      if (rejectedJobs > 0 || droppedJobs > 0) {
        this.logger.warn(
          `${LOG}: ${rejectedJobs} job(s) refused by a worker (queue full) and ${droppedJobs} never ` +
            `reached one (unreachable or unconfigured region); they are dispatched again next interval`
        );
      }

      if (ranOutOfTime) {
        this.logger.warn(
          `${LOG}: ran out of time with monitors still due (monitors=${monitors} jobs=${acceptedJobs}); ` +
            `the next tick continues with the oldest, but intervals are stretching — raise DISPATCH_BATCH_SIZE or add capacity`
        );
      }

      this.logger.debug(
        `${LOG}: tick completed monitors=${monitors} accepted=${acceptedJobs} rejected=${rejectedJobs} ` +
          `dropped=${droppedJobs} in ${Date.now() - startedAt}ms`
      );
    } catch (error) {
      this.logger.error(`${LOG}: tick failed`, error);
    } finally {
      this.isDispatching = false;
    }
  }
}
