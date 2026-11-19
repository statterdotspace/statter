import { Injectable, Logger } from '@nestjs/common';
import { ChildProcessWithoutNullStreams, spawn } from 'child_process';
import {
  CheckJobPayload,
  CheckResultPayload,
  DEFAULT_PING_PACKET_LOSS_THRESHOLD_PCT,
  DEFAULT_PING_PACKETS,
  isString,
  MAX_PING_PACKETS,
  MIN_PING_PACKETS,
  PingConfig,
} from '@statter/utils';
import { Checker } from './checker.interface';
import { zeroPhases } from '../lib/timed-request';
import {
  detectPingFailure,
  evaluatePingStatistics,
  isValidPingHost,
  parsePingStatistics,
} from '../lib/ping-output';

const PING_INTERVAL_SECONDS = 0.2;
const PING_INTERVAL_MS = PING_INTERVAL_SECONDS * 1000;

const KILL_GRACE_MS = 500;

const MIN_PACKET_WAIT_MS = 1000;

export type PingRun =
  | { kind: 'completed'; output: string; exitCode: number | null; elapsedMs: number }
  | { kind: 'timeout'; elapsedMs: number }
  | { kind: 'spawn-error'; message: string; elapsedMs: number };

@Injectable()
export class PingCheckerService implements Checker {
  readonly type = 'ping';
  private readonly logger = new Logger(PingCheckerService.name);

  async execute(job: CheckJobPayload): Promise<CheckResultPayload> {
    const config = (job.config ?? {}) as Partial<PingConfig>;
    const host = isString(config.host) ? config.host.trim() : '';

    if (!host) {
      return this.buildResult(job, 'down', null, 'Ping monitor missing host config');
    }

    if (!isValidPingHost(host)) {
      return this.buildResult(job, 'down', null, `Invalid ping host: "${host}"`);
    }

    const packets = clamp(
      toInt(config.packets, DEFAULT_PING_PACKETS),
      MIN_PING_PACKETS,
      MAX_PING_PACKETS
    );
    const lossThresholdPct = clamp(
      toInt(config.packetLossThresholdPct, DEFAULT_PING_PACKET_LOSS_THRESHOLD_PCT),
      0,
      99
    );

    const run = await this.runPing(host, packets, job.timeoutMs);

    if (run.kind === 'spawn-error') {
      this.logger.error(
        `Ping binary unavailable for monitor=${job.monitorId} region=${job.region}: ${run.message}`
      );
      return this.buildResult(
        job,
        'down',
        null,
        `ICMP ping unavailable on this worker: ${run.message}`
      );
    }

    if (run.kind === 'timeout') {
      return this.buildResult(
        job,
        'timeout',
        run.elapsedMs,
        `Ping to ${host} timed out after ${run.elapsedMs}ms`
      );
    }

    const stats = parsePingStatistics(run.output);
    const failure = detectPingFailure(run.output);

    if (!stats) {
      if (failure?.kind === 'permission') {
        this.logger.error(
          `Worker cannot open an ICMP socket (monitor=${job.monitorId}): ${failure.message}`
        );
        return this.buildResult(
          job,
          'down',
          null,
          `ICMP ping not permitted on this worker: ${failure.message}. The container needs the NET_RAW capability or a permissive net.ipv4.ping_group_range.`
        );
      }

      if (failure?.kind === 'resolve') {
        return this.buildResult(job, 'down', null, `DNS resolution failed: ${failure.message}`);
      }

      return this.buildResult(
        job,
        'down',
        null,
        failure?.message ?? `ping exited with code ${run.exitCode} and no statistics`
      );
    }

    const slowThresholdMs = job.latencyBudget?.thresholdMs ?? job.degradedThresholdMs;
    const evaluation = evaluatePingStatistics({ stats, lossThresholdPct, slowThresholdMs });

    const errorMessage =
      evaluation.status === 'down' && failure
        ? `${evaluation.errorMessage}: ${failure.message}`
        : evaluation.errorMessage;

    return this.buildResult(
      job,
      evaluation.status,
      evaluation.latencyMs === null ? null : Math.round(evaluation.latencyMs),
      errorMessage
    );
  }

  protected runPing(host: string, packets: number, timeoutMs: number): Promise<PingRun> {
    const isBsd = process.platform === 'darwin';
    const packetWaitMs = Math.max(MIN_PACKET_WAIT_MS, timeoutMs - (packets - 1) * PING_INTERVAL_MS);

    const args = ['-n', '-c', String(packets), '-i', String(PING_INTERVAL_SECONDS)];
    if (isBsd) {
      args.push('-W', String(Math.round(packetWaitMs)));
      args.push('-t', String(Math.max(1, Math.ceil(timeoutMs / 1000))));
    } else {
      args.push('-W', String(Math.max(1, Math.ceil(packetWaitMs / 1000))));
    }
    args.push(host);

    return new Promise<PingRun>((resolve) => {
      const startedAt = Date.now();
      let settled = false;
      let child: ChildProcessWithoutNullStreams | undefined;

      const finish = (run: PingRun) => {
        if (settled) return;
        settled = true;
        clearTimeout(killTimer);
        resolve(run);
      };

      const killTimer = setTimeout(() => {
        child?.kill('SIGKILL');
        finish({ kind: 'timeout', elapsedMs: Date.now() - startedAt });
      }, timeoutMs + KILL_GRACE_MS);

      try {
        child = spawn('ping', args, { shell: false, windowsHide: true });
      } catch (error) {
        finish({
          kind: 'spawn-error',
          message: describeSpawnError(error as NodeJS.ErrnoException),
          elapsedMs: Date.now() - startedAt,
        });
        return;
      }

      let output = '';
      const collect = (chunk: Buffer) => {
        if (output.length < 64 * 1024) {
          output += chunk.toString('utf8');
        }
      };
      child.stdout.on('data', collect);
      child.stderr.on('data', collect);

      child.on('error', (error: NodeJS.ErrnoException) => {
        finish({
          kind: 'spawn-error',
          message: describeSpawnError(error),
          elapsedMs: Date.now() - startedAt,
        });
      });

      child.on('close', (code) => {
        finish({ kind: 'completed', output, exitCode: code, elapsedMs: Date.now() - startedAt });
      });
    });
  }

  private buildResult(
    job: CheckJobPayload,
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
      latencyMs,
      responseSizeBytes: null,
      errorMessage,
      ...zeroPhases(),
    };
  }
}

const describeSpawnError = (error: NodeJS.ErrnoException): string => {
  if (error.code === 'ENOENT') return 'the `ping` binary is not installed in this image';
  if (error.code === 'EPERM' || error.code === 'EACCES') {
    return 'this container may not execute `ping` – it needs the NET_RAW capability (see infra/docker/regional-workers.md)';
  }
  return error.message;
};

const toInt = (value: unknown, fallback: number): number => {
  const parsed = typeof value === 'number' ? value : Number(value);
  return Number.isFinite(parsed) ? Math.round(parsed) : fallback;
};

const clamp = (value: number, min: number, max: number): number =>
  Math.min(max, Math.max(min, value));
