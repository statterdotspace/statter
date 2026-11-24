import { Injectable, Logger, OnModuleInit } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import {
  API_CHECK_RESULTS_PATH,
  CheckResultPayload,
  delay,
  describeHttpFailure,
  INTERNAL_API_KEY_HEADER,
  isRetryableHttpStatus,
} from '@statter/utils';
import axios, { AxiosInstance } from 'axios';

const REPORT_ATTEMPTS = 6;

const REPORT_TIMEOUT_MS = 10_000;

/** Backoff, doubled per attempt and capped: 1s, 2s, 4s, 8s, 15s. */
const RETRY_BASE_DELAY_MS = 1_000;
const RETRY_MAX_DELAY_MS = 15_000;

@Injectable()
export class ResultReporterService implements OnModuleInit {
  private readonly logger = new Logger(ResultReporterService.name);
  private readonly http: AxiosInstance;
  private readonly endpoint: string;

  constructor(private readonly configService: ConfigService) {
    const apiBaseUrl = this.configService.getOrThrow<string>('worker.apiBaseUrl');

    this.endpoint = `${apiBaseUrl}${API_CHECK_RESULTS_PATH}`;
    this.http = axios.create({
      timeout: REPORT_TIMEOUT_MS,
      headers: {
        'Content-Type': 'application/json',
        [INTERNAL_API_KEY_HEADER]: this.configService.getOrThrow<string>('app.internalApiKey'),
      },
    });
  }

  onModuleInit(): void {
    this.logger.log(`Reporting check results to ${this.endpoint}`);
  }

  /** Resolves once the result is stored, or once every attempt has failed. */
  async report(result: CheckResultPayload): Promise<boolean> {
    for (let attempt = 1; attempt <= REPORT_ATTEMPTS; attempt++) {
      try {
        await this.http.post(this.endpoint, result);
        return true;
      } catch (error) {
        const { status, message, body } = describeHttpFailure(error);

        if (!isRetryableHttpStatus(status)) {
          this.logger.error(
            `API refused the check result for monitor=${result.monitorId} ` +
              `(status=${status}): ${body ?? message}`
          );
          return false;
        }

        if (attempt === REPORT_ATTEMPTS) {
          this.logger.error(
            `Could not report the check result for monitor=${result.monitorId} after ` +
              `${attempt} attempt(s) (status=${status ?? 'none'}): ${message}`
          );
          return false;
        }

        await delay(Math.min(RETRY_BASE_DELAY_MS * 2 ** (attempt - 1), RETRY_MAX_DELAY_MS));
      }
    }

    return false;
  }
}
