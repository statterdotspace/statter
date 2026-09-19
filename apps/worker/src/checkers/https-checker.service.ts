import { Injectable } from '@nestjs/common';
import {
  CheckJobPayload,
  CheckResultPayload,
  CheckTimingPhases,
  HttpConfig,
  KeywordMode,
  MAX_KEYWORD_SCAN_BYTES,
} from '@statter/utils';
import { Checker } from './checker.interface';
import { addPhases, timedRequest, TimedRequestError, zeroPhases } from '../lib/timed-request';

const DEFAULT_MAX_REDIRECTS = 10;

@Injectable()
export class HttpsCheckerService implements Checker {
  readonly type = 'https';

  async execute(job: CheckJobPayload): Promise<CheckResultPayload> {
    const config = (job.config ?? {}) as Partial<HttpConfig>;

    if (!job.url) {
      return this.buildResult(job, {
        status: 'down',
        statusCode: null,
        latencyMs: 0,
        responseSizeBytes: null,
        errorMessage: 'HTTP monitor missing URL',
        phases: zeroPhases(),
      });
    }

    const followRedirects = config['followRedirects'] !== false;
    const maxRedirects = followRedirects
      ? Number(config['maxRedirects'] ?? DEFAULT_MAX_REDIRECTS)
      : 0;

    try {
      const hop = await this.followChain(job.url, job.timeoutMs, maxRedirects);
      const expectedStatus = job.expectedStatus ?? 200;

      if (hop.statusCode !== expectedStatus) {
        return this.buildResult(job, {
          status: 'down',
          statusCode: hop.statusCode,
          latencyMs: hop.totalMs,
          responseSizeBytes: hop.responseSizeBytes,
          errorMessage: `Unexpected HTTP status. Expected ${expectedStatus}, got ${hop.statusCode}`,
          phases: hop.phases,
        });
      }

      const keywordFailure = this.checkKeyword(hop.body, config.keyword, config.keywordMode);
      if (keywordFailure) {
        return this.buildResult(job, {
          status: 'down',
          statusCode: hop.statusCode,
          latencyMs: hop.totalMs,
          responseSizeBytes: hop.responseSizeBytes,
          errorMessage: keywordFailure,
          phases: hop.phases,
        });
      }

      // A latency budget is a stricter promise than the legacy degraded
      // threshold, so it wins when both are configured.
      const slowThresholdMs = job.latencyBudget?.thresholdMs ?? job.degradedThresholdMs;
      const isDegraded =
        typeof slowThresholdMs === 'number' && slowThresholdMs > 0 && hop.totalMs > slowThresholdMs;

      return this.buildResult(job, {
        status: isDegraded ? 'degraded' : 'up',
        statusCode: hop.statusCode,
        latencyMs: hop.totalMs,
        responseSizeBytes: hop.responseSizeBytes,
        errorMessage: isDegraded
          ? `Response too slow: ${hop.totalMs}ms (threshold: ${slowThresholdMs}ms)`
          : null,
        phases: hop.phases,
      });
    } catch (error) {
      const failure = error as TimedRequestError;

      return this.buildResult(job, {
        status: failure.isTimeout ? 'timeout' : 'down',
        statusCode: null,
        latencyMs: failure.elapsedMs ?? 0,
        responseSizeBytes: null,
        errorMessage: failure.message,
        phases: zeroPhases(),
      });
    }
  }

  /**
   * Walks the redirect chain, timing every hop. Phases are summed across the
   * chain so a slow redirect is attributed to the layer that spent the time
   * rather than disappearing into the total.
   */
  private async followChain(startUrl: string, timeoutMs: number, maxRedirects: number) {
    let url = startUrl;
    let phases: CheckTimingPhases = zeroPhases();
    let totalMs = 0;

    for (let hopIndex = 0; hopIndex <= maxRedirects; hopIndex += 1) {
      const response = await timedRequest(url, {
        timeoutMs,
        maxBodyBytes: MAX_KEYWORD_SCAN_BYTES,
      });

      phases = addPhases(phases, response.phases);
      totalMs += response.totalMs;

      if (!response.redirectTo || hopIndex === maxRedirects) {
        return { ...response, phases, totalMs };
      }

      url = response.redirectTo;
    }

    // Unreachable: the loop always returns on its last iteration.
    throw new TimedRequestError('Redirect chain exhausted', false, totalMs);
  }

  private buildResult(
    job: CheckJobPayload,
    result: {
      status: CheckResultPayload['status'];
      statusCode: number | null;
      latencyMs: number;
      responseSizeBytes: number | null;
      errorMessage: string | null;
      phases: CheckTimingPhases;
    }
  ): CheckResultPayload {
    return {
      monitorId: job.monitorId,
      checkedAt: new Date().toISOString(),
      region: job.region,
      status: result.status,
      statusCode: result.statusCode,
      latencyMs: result.latencyMs,
      responseSizeBytes: result.responseSizeBytes,
      errorMessage: result.errorMessage,
      ...result.phases,
    };
  }

  private checkKeyword(
    body: Buffer,
    keyword: string | undefined,
    mode: KeywordMode | undefined
  ): string | null {
    if (!keyword || keyword.length === 0) {
      return null;
    }

    const effectiveMode: KeywordMode = mode ?? 'contains';
    const scanBytes = Math.min(body.byteLength, MAX_KEYWORD_SCAN_BYTES);
    const text = body.subarray(0, scanBytes).toString('utf8');
    const found = text.includes(keyword);

    if (effectiveMode === 'contains' && !found) {
      return `Keyword "${keyword}" not found in response body`;
    }
    if (effectiveMode === 'not_contains' && found) {
      return `Forbidden keyword "${keyword}" found in response body`;
    }
    return null;
  }
}
