import { Injectable, Logger } from '@nestjs/common';
import { createConnection, Socket } from 'net';
import { CheckJobPayload, CheckResultPayload, isNumber, TcpConfig } from '@statter/utils';
import { Checker } from './checker.interface';

@Injectable()
export class TcpCheckerService implements Checker {
  readonly type = 'tcp';
  private readonly logger = new Logger(TcpCheckerService.name);

  async execute(job: CheckJobPayload): Promise<CheckResultPayload> {
    const startedAt = Date.now();
    const config = (job.config ?? {}) as Partial<TcpConfig>;
    const host = config.host;
    const port = config.port;

    if (!host || !port) {
      return this.buildResult(job, startedAt, 'down', null, 'TCP monitor missing host/port config');
    }

    return new Promise<CheckResultPayload>((resolve) => {
      let socket: Socket | null = null;
      let settled = false;

      const finish = (result: CheckResultPayload) => {
        if (settled) return;
        settled = true;
        if (socket) {
          socket.removeAllListeners();
          socket.destroy();
        }
        resolve(result);
      };

      try {
        socket = createConnection({ host, port });
      } catch (error) {
        finish(this.buildResult(job, startedAt, 'down', null, (error as Error).message));
        return;
      }

      socket.setTimeout(job.timeoutMs);

      socket.once('connect', () => {
        const latencyMs = Date.now() - startedAt;
        const isDegraded = isNumber(job.degradedThresholdMs) && latencyMs > job.degradedThresholdMs;
        finish(
          this.buildResult(
            job,
            startedAt,
            isDegraded ? 'degraded' : 'up',
            latencyMs,
            isDegraded
              ? `Connect too slow: ${latencyMs}ms (threshold: ${job.degradedThresholdMs}ms)`
              : null
          )
        );
      });

      socket.once('timeout', () => {
        finish(
          this.buildResult(
            job,
            startedAt,
            'timeout',
            null,
            `TCP connect timeout to ${host}:${port}`
          )
        );
      });

      socket.once('error', (error) => {
        finish(this.buildResult(job, startedAt, 'down', null, error.message));
      });
    });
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
