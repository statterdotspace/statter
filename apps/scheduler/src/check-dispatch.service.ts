import { Injectable, Logger, OnModuleInit } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import {
  CheckJobBatchAck,
  CheckJobPayload,
  describeHttpFailure,
  INTERNAL_API_KEY_HEADER,
  isRetryableHttpStatus,
  WORKER_CHECKS_PATH,
} from '@statter/utils';
import axios, { AxiosInstance } from 'axios';

/** A dispatch only queues jobs on the worker, so it must answer fast. */
const REQUEST_TIMEOUT_MS = 5_000;

/** Attempts per region per batch; a tick has no time for more. */
const ATTEMPTS = 2;

export interface RegionDispatchResult {
  accepted: number;
  rejected: number;
  /** Never reached a worker: no endpoint, or every attempt failed. */
  dropped: number;
}

/**
 * Sends one region's jobs in a single POST. At-most-once: an unreachable worker loses
 * that tick's jobs and the monitor comes back when its interval elapses.
 */
@Injectable()
export class CheckDispatchService implements OnModuleInit {
  private readonly logger = new Logger(CheckDispatchService.name);
  private readonly http: AxiosInstance;
  private readonly endpoints: Record<string, string>;
  /** Warn once per unconfigured region, not every minute. */
  private readonly warnedRegions = new Set<string>();

  constructor(private readonly configService: ConfigService) {
    this.endpoints = this.configService.get<Record<string, string>>('worker.endpoints') ?? {};
    this.http = axios.create({
      timeout: REQUEST_TIMEOUT_MS,
      headers: {
        'Content-Type': 'application/json',
        [INTERNAL_API_KEY_HEADER]: this.configService.getOrThrow<string>('app.internalApiKey'),
      },
    });
  }

  onModuleInit(): void {
    const regions = Object.keys(this.endpoints);

    if (!regions.length) {
      this.logger.error(
        'No worker endpoints configured — set WORKER_ENDPOINTS (e.g. "eu=http://localhost:4100"), ' +
          'otherwise no check will ever be dispatched'
      );
      return;
    }

    this.logger.log(
      `Dispatching over HTTP to ${regions.length} region(s): ${regions
        .map((region) => `${region}=${this.endpoints[region]}`)
        .join(', ')}`
    );
  }

  /** Resolves even when the worker is unreachable; the counters say what landed. */
  async dispatchRegion(region: string, jobs: CheckJobPayload[]): Promise<RegionDispatchResult> {
    if (!jobs.length) return { accepted: 0, rejected: 0, dropped: 0 };

    const baseUrl = this.endpoints[region];

    if (!baseUrl) {
      if (!this.warnedRegions.has(region)) {
        this.warnedRegions.add(region);
        this.logger.warn(
          `No worker endpoint for region="${region}" — its jobs are dropped until WORKER_ENDPOINTS lists it`
        );
      }

      return { accepted: 0, rejected: 0, dropped: jobs.length };
    }

    const url = `${baseUrl}${WORKER_CHECKS_PATH}`;

    for (let attempt = 1; attempt <= ATTEMPTS; attempt++) {
      try {
        const { data } = await this.http.post<CheckJobBatchAck>(url, { region, jobs });

        return {
          accepted: Number(data?.accepted ?? jobs.length),
          rejected: Number(data?.rejected ?? 0),
          dropped: 0,
        };
      } catch (error) {
        const { status, message } = describeHttpFailure(error);

        if (!isRetryableHttpStatus(status) || attempt === ATTEMPTS) {
          this.logger.error(
            `Dispatch to region="${region}" failed after ${attempt} attempt(s) ` +
              `(${jobs.length} job(s), status=${status ?? 'none'}): ${message}`
          );
          break;
        }
      }
    }

    return { accepted: 0, rejected: 0, dropped: jobs.length };
  }
}
