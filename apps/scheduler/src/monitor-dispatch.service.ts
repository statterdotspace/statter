import { Injectable, Logger, OnModuleInit } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { MonitorOrm, MonitorStatus, MonitorType } from '@statter/database';
import { Cron, CronExpression } from '@nestjs/schedule';
import { CheckJobPayload } from '@statter/utils';
import { Repository } from 'typeorm';
import { randomUUID } from 'crypto';
import { RabbitMqPublisherService } from './rabbitmq-publisher.service';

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
    this.logger.log('Scheduler started (cron-based) with interval=1m');
    void this.dispatchDueMonitors();
  }

  @Cron(CronExpression.EVERY_MINUTE, {
    name: 'monitor-dispatch',
  })
  async handleCronTick(): Promise<void> {
    Logger.log('Scheduler started');
    await this.dispatchDueMonitors();
  }

  private async dispatchDueMonitors(): Promise<void> {
    if (this.isDispatching) {
      return;
    }

    this.isDispatching = true;
    const now = new Date();
    const batchSize = this.readPositiveInt('SCHEDULER_BATCH_SIZE', 200);

    try {
      const dueMonitors = await this.monitorRepo
        .createQueryBuilder('monitor')
        .where('monitor.status = :status', { status: MonitorStatus.ACTIVE })
        // Heartbeat monitors are push-based (dead man's switch); the worker
        // never checks them, the API's overdue detector opens their incidents.
        .andWhere('monitor.type != :heartbeat', { heartbeat: MonitorType.HEARTBEAT })
        .andWhere(
          `EXTRACT(EPOCH FROM (NOW() - COALESCE(monitor.last_queued_at, monitor.last_check_at, monitor.created_at))) >= monitor.interval_seconds`
        )
        .orderBy('monitor.last_queued_at', 'ASC', 'NULLS FIRST')
        .limit(batchSize)
        .getMany();

      // One job per monitor × region: the same check runs in every location the
      // monitor names, each through that region's own queue.
      const jobsByMonitor = dueMonitors.map((monitor) => ({
        monitor,
        regions: [...new Set(monitor.regions ?? [])],
      }));

      const dispatchable = jobsByMonitor.filter((entry) => entry.regions.length > 0);
      const skipped = jobsByMonitor.length - dispatchable.length;

      if (skipped > 0) {
        this.logger.warn(`${skipped} due monitor(s) have no regions configured and were skipped`);
      }

      if (dispatchable.length > 0) {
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
                // Only an armed budget travels with the job — the worker uses it
                // to mark checks degraded against the same ceiling the API pages on.
                latencyBudget:
                  monitor.latencyBudget?.enabled === true
                    ? {
                        percentile: monitor.latencyBudget.percentile,
                        thresholdMs: monitor.latencyBudget.thresholdMs,
                        forConsecutiveChecks: monitor.latencyBudget.forConsecutiveChecks,
                      }
                    : null,
                config: monitor.config ?? null,
                queuedAt: now.toISOString(),
              };

              await this.rabbitMqPublisherService.publishCheckJob(job);
            })
          )
        );

        // `last_queued_at` is stamped once per monitor, not once per job: the
        // interval belongs to the monitor, so N regions on one tick must not
        // make the next tick come sooner or later than `interval_seconds`.
        await this.monitorRepo
          .createQueryBuilder()
          .update()
          .set({ lastQueuedAt: () => "DATE_TRUNC('second', NOW())" })
          .whereInIds(dispatchable.map(({ monitor }) => monitor.id))
          .execute();
      }
      const publishedJobs = dispatchable.reduce((total, entry) => total + entry.regions.length, 0);
      this.logger.debug(
        `Dispatch tick completed: monitors=${dispatchable.length} jobs=${publishedJobs}`
      );
    } catch (error) {
      this.logger.error('Scheduler tick failed', error);
    } finally {
      this.isDispatching = false;
    }
  }

  private readPositiveInt(envName: string, fallback: number): number {
    const value = Number(process.env[envName] ?? fallback);
    if (!Number.isFinite(value) || value <= 0) {
      return fallback;
    }

    return Math.floor(value);
  }
}
