import { Injectable } from '@nestjs/common';
import { connect, TLSSocket } from 'tls';
import {
  CheckJobPayload,
  CheckResultPayload,
  DEFAULT_SSL_PORT,
  DEFAULT_SSL_WARN_DAYS,
  SslConfig,
} from '@statter/utils';
import { Checker } from './checker.interface';

const MS_IN_DAY = 24 * 60 * 60 * 1000;

@Injectable()
export class SslCheckerService implements Checker {
  readonly type = 'ssl';

  async execute(job: CheckJobPayload): Promise<CheckResultPayload> {
    const startedAt = Date.now();
    const config = (job.config ?? {}) as Partial<SslConfig>;
    const host = config.host;
    const port = config.port ?? DEFAULT_SSL_PORT;
    const warnDays = config.warnDays ?? DEFAULT_SSL_WARN_DAYS;

    if (!host) {
      return this.buildResult(job, startedAt, 'down', null, 'SSL monitor missing host config');
    }

    return new Promise<CheckResultPayload>((resolve) => {
      let socket: TLSSocket | null = null;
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
        socket = connect({
          host,
          port,
          servername: host,
          timeout: job.timeoutMs,
          rejectUnauthorized: false,
        });
      } catch (error) {
        finish(this.buildResult(job, startedAt, 'down', null, (error as Error).message));
        return;
      }

      const activeSocket = socket;
      activeSocket.once('secureConnect', () => {
        const latencyMs = Date.now() - startedAt;
        const cert = activeSocket.getPeerCertificate();

        if (!cert || Object.keys(cert).length === 0 || !cert.valid_to) {
          finish(this.buildResult(job, startedAt, 'down', latencyMs, 'No peer certificate presented'));
          return;
        }

        const validTo = new Date(cert.valid_to).getTime();
        if (Number.isNaN(validTo)) {
          finish(this.buildResult(job, startedAt, 'down', latencyMs, `Invalid certificate expiry: ${cert.valid_to}`));
          return;
        }

        const validToIso = new Date(validTo).toISOString();
        const daysLeft = Math.floor((validTo - Date.now()) / MS_IN_DAY);

        if (daysLeft < 0) {
          finish(
            this.buildResult(
              job,
              startedAt,
              'down',
              latencyMs,
              `Certificate expired ${Math.abs(daysLeft)} day(s) ago (valid_to=${cert.valid_to})`,
              validToIso
            )
          );
          return;
        }

        if (daysLeft <= warnDays) {
          finish(
            this.buildResult(
              job,
              startedAt,
              'degraded',
              latencyMs,
              `Certificate expires in ${daysLeft} day(s) (threshold: ${warnDays}) — CN=${cert.subject?.CN ?? '?'}`,
              validToIso
            )
          );
          return;
        }

        finish(this.buildResult(job, startedAt, 'up', latencyMs, null, validToIso));
      });

      activeSocket.once('timeout', () => {
        finish(this.buildResult(job, startedAt, 'timeout', null, `TLS handshake timeout to ${host}:${port}`));
      });

      activeSocket.once('error', (error) => {
        finish(this.buildResult(job, startedAt, 'down', null, error.message));
      });
    });
  }

  private buildResult(
    job: CheckJobPayload,
    startedAt: number,
    status: CheckResultPayload['status'],
    latencyMs: number | null,
    errorMessage: string | null,
    sslExpiresAt: string | null = null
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
      sslExpiresAt,
    };
  }
}
