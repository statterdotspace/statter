import { Injectable, Logger, OnModuleInit } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { MonitorOrm, MonitorStatus, MonitorType } from '@statter/database';
import { Cron, CronExpression } from '@nestjs/schedule';
import { CheckJobPayload } from '@statter/utils';
import { Repository } from 'typeorm';
import { randomUUID } from 'crypto';
import { RabbitMqPublisherService } from './rabbitmq-publisher.service';

/** Prefix for this job's logs: `[DISPATCH]: …`. */
const LOG = '[DISPATCH]';

/** Monitors per batch — a page size, not a cap on what a tick may serve. */
const DISPATCH_BATCH_SIZE = 200;

/** A tick must finish before the next minute; the rest waits for that tick. */
const TICK_BUDGET_MS = 50_000;

@Injectable()
export class MonitorDispatchService implements OnModuleInit {
  private readonly logger = new Logger(MonitorDispatchService.name);
  private isDispatching = false;

  constructor(
    @InjectRepository(MonitorOrm)
    private readonly monitorRepo: Repository<MonitorOrm>,
    private readonly rabbitMqPublisherService: RabbitMqPublisherService
  ) {}

  async onModuleInit(): Promise<void> {
    this.logger.log(`${LOG}: started (cron-based), interval=1m`);
    void this.dispatchDueMonitors();
  }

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
    let publishedJobs = 0;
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

        // One job per monitor × region, each through that region's own queue.
        const jobsByMonitor = dueMonitors.map((monitor) => ({
          monitor,
          regions: [...new Set(monitor.regions ?? [])],
        }));

        const dispatchable = jobsByMonitor.filter((entry) => entry.regions.length > 0);
        const queuedAt = new Date();

        skippedWithoutRegions += jobsByMonitor.length - dispatchable.length;

        await Promise.all(
          dispatchable.flatMap(({ monitor, regions }) =>
            regions.map(async (region) => {
              const job: CheckJobPayload = {
                jobId: randomUUID(),
                monitorId: monitor.id,
                workspaceId: monitor.workspaceId,
                url: monitor.url ?? null,
                type: monitor.type,
                region,
                timeoutMs: monitor.timeoutMs,
                expectedStatus: monitor.expectedStatus ?? null,
                degradedThresholdMs: monitor.degradedThresholdMs ?? null,
                // Only an armed budget travels: the worker marks degraded
                // against the same ceiling the API pages on.
                latencyBudget:
                  monitor.latencyBudget?.enabled === true
                    ? {
                        percentile: monitor.latencyBudget.percentile,
                        thresholdMs: monitor.latencyBudget.thresholdMs,
                        forConsecutiveChecks: monitor.latencyBudget.forConsecutiveChecks,
                      }
                    : null,
                config: monitor.config ?? null,
                queuedAt: queuedAt.toISOString(),
              };

              await this.rabbitMqPublisherService.publishCheckJob(job);
            })
          )
        );

        // Once per monitor, not per job — the interval belongs to the monitor.
        // Region-less monitors are stamped too, or the loop would refetch them.
        await this.monitorRepo
          .createQueryBuilder()
          .update()
          .set({ lastQueuedAt: () => "DATE_TRUNC('second', NOW())" })
          .whereInIds(jobsByMonitor.map(({ monitor }) => monitor.id))
          .execute();

        monitors += dispatchable.length;
        publishedJobs += dispatchable.reduce((total, entry) => total + entry.regions.length, 0);

        // A short batch means everything due has been served.
        if (dueMonitors.length < batchSize) break;
      }

      if (skippedWithoutRegions > 0) {
        this.logger.warn(
          `${LOG}: ${skippedWithoutRegions} due monitor(s) have no regions configured and were skipped`
        );
      }

      if (ranOutOfTime) {
        this.logger.warn(
          `${LOG}: ran out of time with monitors still due (monitors=${monitors} jobs=${publishedJobs}); ` +
            `the next tick continues with the oldest, but intervals are stretching — raise DISPATCH_BATCH_SIZE or add capacity`
        );
      }

      this.logger.debug(
        `${LOG}: tick completed monitors=${monitors} jobs=${publishedJobs} in ${
          Date.now() - startedAt
        }ms`
      );
    } catch (error) {
      this.logger.error(`${LOG}: tick failed`, error);
    } finally {
      this.isDispatching = false;
    }
  }
}
