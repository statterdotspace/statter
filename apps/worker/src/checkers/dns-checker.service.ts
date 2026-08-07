import { Injectable } from '@nestjs/common';
import { Resolver } from 'dns/promises';
import { CheckJobPayload, CheckResultPayload, DnsConfig } from '@statter/utils';
import { Checker } from './checker.interface';

@Injectable()
export class DnsCheckerService implements Checker {
  readonly type = 'dns';

  async execute(job: CheckJobPayload): Promise<CheckResultPayload> {
    const startedAt = Date.now();
    const config = (job.config ?? {}) as Partial<DnsConfig>;
    const hostname = config.hostname;
    const recordType = config.recordType;
    const expectedValue = config.expectedValue?.trim();

    if (!hostname || !recordType) {
      return this.buildResult(job, startedAt, 'down', null, 'DNS monitor missing hostname/recordType config');
    }

    try {
      const resolver = new Resolver({ timeout: job.timeoutMs, tries: 1 });
      const records = await this.resolveRecords(resolver, hostname, recordType);
      const latencyMs = Date.now() - startedAt;

      if (records.length === 0) {
        return this.buildResult(job, startedAt, 'down', latencyMs, `No ${recordType} records for ${hostname}`);
      }

      if (expectedValue) {
        const matches = records.some((value) => value === expectedValue);
        if (!matches) {
          return this.buildResult(
            job,
            startedAt,
            'down',
            latencyMs,
            `Expected ${recordType} record "${expectedValue}" not found. Got: ${records.join(', ')}`
          );
        }
      }

      const isDegraded =
        typeof job.degradedThresholdMs === 'number' && latencyMs > job.degradedThresholdMs;
      return this.buildResult(
        job,
        startedAt,
        isDegraded ? 'degraded' : 'up',
        latencyMs,
        isDegraded
          ? `DNS resolve too slow: ${latencyMs}ms (threshold: ${job.degradedThresholdMs}ms)`
          : null
      );
    } catch (error) {
      const err = error as NodeJS.ErrnoException;
      const latencyMs = Date.now() - startedAt;
      const isTimeout = err.code === 'ETIMEOUT' || err.code === 'ETIMEDOUT';
      return this.buildResult(
        job,
        startedAt,
        isTimeout ? 'timeout' : 'down',
        latencyMs,
        err.code ?? err.message
      );
    }
  }

  private async resolveRecords(
    resolver: Resolver,
    hostname: string,
    recordType: DnsConfig['recordType']
  ): Promise<string[]> {
    switch (recordType) {
      case 'A':
        return resolver.resolve4(hostname);
      case 'AAAA':
        return resolver.resolve6(hostname);
      case 'CNAME':
        return resolver.resolveCname(hostname);
      case 'NS':
        return resolver.resolveNs(hostname);
      case 'MX': {
        const mx = await resolver.resolveMx(hostname);
        return mx.map((r) => r.exchange);
      }
      case 'TXT': {
        const txt = await resolver.resolveTxt(hostname);
        return txt.map((chunks) => chunks.join(''));
      }
    }
  }

  private buildResult(
    job: CheckJobPayload,
    startedAt: number,
    status: CheckResultPayload['status'],
    latencyMs: number | null,
    errorMessage: string | null
  ): CheckResultPayload {
    return {
      monitorId: job.monitorId,
      checkedAt: new Date().toISOString(),
      region: job.region,
      status,
      statusCode: null,
      latencyMs: latencyMs ?? Date.now() - startedAt,
      responseSizeBytes: null,
      errorMessage,
    };
  }
}
