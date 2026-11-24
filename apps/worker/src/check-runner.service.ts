import { Injectable, Logger, OnApplicationShutdown } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { CheckJobBatchAck, CheckJobPayload } from '@statter/utils';
import { ExecutionService } from './execution.service';
import { ResultReporterService } from './result-reporter.service';
import { admitJob } from './lib/job-admission';
import { createJobIdMemory } from './lib/job-id-memory';
import { waitUntil } from './lib/wait-until';

/** Jobs allowed to wait for a slot. One dispatch carries 200, so this far behind is broken. */
const MAX_IN_FLIGHT_JOBS = 2_000;

/** How long a shutdown waits for the checks already in flight. */
const DRAIN_TIMEOUT_MS = 15_000;

/** Window for spotting a redelivered dispatch; a retry arrives within seconds. */
const REMEMBERED_JOB_IDS = 10_000;

const DEFAULT_CONCURRENCY = 10;

@Injectable()
export class CheckRunnerService implements OnApplicationShutdown {
  private readonly logger = new Logger(CheckRunnerService.name);
  private readonly pending: CheckJobPayload[] = [];
  private readonly seenJobIds = createJobIdMemory(REMEMBERED_JOB_IDS);
  private readonly region: string;
  private readonly concurrency: number;
  private running = 0;
  private draining = false;

  constructor(
    private readonly configService: ConfigService,
    private readonly executionService: ExecutionService,
    private readonly resultReporterService: ResultReporterService
  ) {
    this.region = this.configService.getOrThrow<string>('worker.region');
    const configured = Number(this.configService.get<number>('worker.concurrency'));
    this.concurrency = configured > 0 ? configured : DEFAULT_CONCURRENCY;
  }

  /** Takes on what there is room for and starts working through it. */
  accept(jobs: CheckJobPayload[]): CheckJobBatchAck {
    let rejected = 0;
    let redelivered = 0;

    for (const job of jobs) {
      const rejection = admitJob(job, {
        region: this.region,
        draining: this.draining,
        inFlight: this.pending.length + this.running,
        maxInFlight: MAX_IN_FLIGHT_JOBS,
      });

      if (rejection) {
        rejected++;

        if (rejection === 'foreign-region') {
          this.logger.warn(
            `Refused job=${job.jobId} for foreign region expected=${this.region} actual=${job.region}`
          );
        }

        continue;
      }

      if (!this.seenJobIds.remember(job.jobId)) {
        redelivered++;
        continue;
      }

      this.pending.push(job);
    }

    if (redelivered > 0) {
      this.logger.warn(
        `Ignored ${redelivered} of ${jobs.length} dispatched job(s) already taken on ` +
          `(the scheduler redelivered a batch whose answer it never saw)`
      );
    }

    if (rejected > 0) {
      this.logger.warn(
        `Refused ${rejected} of ${jobs.length} dispatched job(s) ` +
          `(pending=${this.pending.length} running=${this.running})`
      );
    }

    this.fillFreeSlots();

    return { accepted: jobs.length - rejected, rejected };
  }

  async onApplicationShutdown(): Promise<void> {
    this.draining = true;
    this.pending.length = 0;

    const drained = await waitUntil(() => this.running === 0, DRAIN_TIMEOUT_MS);

    if (!drained) {
      this.logger.warn(`Shutting down with ${this.running} check(s) still in flight`);
    }
  }

  private fillFreeSlots(): void {
    while (this.running < this.concurrency && this.pending.length > 0) {
      const job = this.pending.shift();
      if (!job) return;

      this.running++;
      void this.performCheck(job).finally(() => {
        this.running--;
        this.fillFreeSlots();
      });
    }
  }

  private async performCheck(job: CheckJobPayload): Promise<void> {
    try {
      this.logger.debug(`Processing check job ${job.jobId} for monitor ${job.monitorId}`);

      const result = await this.executionService.execute(job);
      if (result) await this.resultReporterService.report(result);
    } catch (error) {
      this.logger.error(`Failed to process check job ${job.jobId}: ${(error as Error).message}`);
    }
  }
}
