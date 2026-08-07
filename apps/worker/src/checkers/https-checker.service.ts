import { Injectable } from '@nestjs/common';
import axios, { AxiosError } from 'axios';
import {
  CheckJobPayload,
  CheckResultPayload,
  HttpConfig,
  KeywordMode,
  MAX_KEYWORD_SCAN_BYTES,
} from '@statter/utils';
import { Checker } from './checker.interface';

@Injectable()
export class HttpsCheckerService implements Checker {
  readonly type = 'https';

  async execute(job: CheckJobPayload): Promise<CheckResultPayload> {
    const startedAt = Date.now();
    const config = (job.config ?? {}) as Partial<HttpConfig>;

    if (!job.url) {
      return {
        monitorId: job.monitorId,
        checkedAt: new Date().toISOString(),
        region: job.region,
        status: 'down',
        statusCode: null,
        latencyMs: 0,
        responseSizeBytes: null,
        errorMessage: 'HTTP monitor missing URL',
      };
    }

    try {
      const response = await axios.get<ArrayBuffer>(job.url, {
        timeout: job.timeoutMs,
        responseType: 'arraybuffer',
        validateStatus: () => true,
      });

      const latencyMs = Date.now() - startedAt;
      const statusCode = response.status;
      const responseSizeBytes = this.detectResponseSize(response.data, response.headers);
      const expectedStatus = job.expectedStatus ?? 200;
      const isExpectedStatus = statusCode === expectedStatus;

      if (!isExpectedStatus) {
        return {
          monitorId: job.monitorId,
          checkedAt: new Date().toISOString(),
          region: job.region,
          status: 'down',
          statusCode,
          latencyMs,
          responseSizeBytes,
          errorMessage: `Unexpected HTTP status. Expected ${expectedStatus}, got ${statusCode}`,
        };
      }

      const keywordFailure = this.checkKeyword(response.data, config.keyword, config.keywordMode);
      if (keywordFailure) {
        return {
          monitorId: job.monitorId,
          checkedAt: new Date().toISOString(),
          region: job.region,
          status: 'down',
          statusCode,
          latencyMs,
          responseSizeBytes,
          errorMessage: keywordFailure,
        };
      }

      const isDegraded =
        typeof job.degradedThresholdMs === 'number' && latencyMs > job.degradedThresholdMs;

      return {
        monitorId: job.monitorId,
        checkedAt: new Date().toISOString(),
        region: job.region,
        status: isDegraded ? 'degraded' : 'up',
        statusCode,
        latencyMs,
        responseSizeBytes,
        errorMessage: isDegraded
          ? `Response too slow: ${latencyMs}ms (threshold: ${job.degradedThresholdMs}ms)`
          : null,
      };
    } catch (error) {
      const latencyMs = Date.now() - startedAt;
      const axiosError = error as AxiosError;
      const isTimeoutError = axiosError.code === 'ECONNABORTED';

      return {
        monitorId: job.monitorId,
        checkedAt: new Date().toISOString(),
        region: job.region,
        status: isTimeoutError ? 'timeout' : 'down',
        statusCode: axiosError.response?.status ?? null,
        latencyMs,
        responseSizeBytes: null,
        errorMessage: axiosError.message,
      };
    }
  }

  private detectResponseSize(data: ArrayBuffer, headers: Record<string, unknown>): number | null {
    const contentLength = headers['content-length'];
    if (!contentLength || typeof contentLength !== 'string') {
      return null;
    }
    const parsed = Number(contentLength);

    if (Number.isFinite(parsed) && parsed >= 0) {
      return parsed;
    }

    return data.byteLength;
  }

  private checkKeyword(
    data: ArrayBuffer | Buffer | Uint8Array,
    keyword: string | undefined,
    mode: KeywordMode | undefined
  ): string | null {
    if (!keyword || keyword.length === 0) {
      return null;
    }

    const effectiveMode: KeywordMode = mode ?? 'contains';
    const source = Buffer.isBuffer(data)
      ? data
      : Buffer.from(data instanceof Uint8Array ? data : new Uint8Array(data));
    const scanBytes = Math.min(source.byteLength, MAX_KEYWORD_SCAN_BYTES);
    const body = source.subarray(0, scanBytes).toString('utf8');
    const found = body.includes(keyword);

    if (effectiveMode === 'contains' && !found) {
      return `Keyword "${keyword}" not found in response body`;
    }
    if (effectiveMode === 'not_contains' && found) {
      return `Forbidden keyword "${keyword}" found in response body`;
    }
    return null;
  }
}
