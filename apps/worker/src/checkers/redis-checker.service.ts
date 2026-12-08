import { Injectable } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import Redis from 'ioredis';
import { CheckJobPayload, CheckResultPayload } from '@statter/utils';
import { DatabaseProbeTarget, runDatabaseCheck } from '../lib/database-check';
import { Checker } from './checker.interface';

@Injectable()
export class RedisCheckerService implements Checker {
  readonly type = 'redis';
  private readonly allowPrivateTargets: boolean;

  constructor(configService: ConfigService) {
    this.allowPrivateTargets = configService.get<boolean>('worker.allowPrivateTargets') ?? false;
  }

  execute(job: CheckJobPayload): Promise<CheckResultPayload> {
    return runDatabaseCheck(job, 'Redis', this.allowPrivateTargets, (target) => this.probe(target));
  }

  private async probe({ address, servername, config, timeoutMs }: DatabaseProbeTarget) {
    const redis = new Redis({
      host: address,
      port: config.port,
      username: config.username,
      password: config.password,
      db: config.db ?? 0,
      tls: config.tls ? { servername, rejectUnauthorized: !config.tlsSkipVerify } : undefined,
      lazyConnect: true,
      connectTimeout: timeoutMs,
      commandTimeout: timeoutMs,
      maxRetriesPerRequest: 0,
      retryStrategy: () => null,
      enableOfflineQueue: false,
      enableReadyCheck: false,
    });
    let socketError: Error | null = null;
    redis.on('error', (error: Error) => {
      socketError ??= error;
    });

    try {
      await redis.connect();
      const reply = await redis.ping();
      if (reply !== 'PONG') {
        throw new Error(`Unexpected PING reply: ${reply}`);
      }
    } catch (error) {
      throw socketError ?? error;
    } finally {
      redis.disconnect();
    }
  }
}
