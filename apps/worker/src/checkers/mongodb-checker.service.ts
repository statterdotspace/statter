import { Injectable } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { isIPv6 } from 'net';
import { MongoClient } from 'mongodb';
import { CheckJobPayload, CheckResultPayload } from '@statter/utils';
import { DatabaseProbeTarget, runDatabaseCheck } from '../lib/database-check';
import { Checker } from './checker.interface';

@Injectable()
export class MongodbCheckerService implements Checker {
  readonly type = 'mongodb';
  private readonly allowPrivateTargets: boolean;

  constructor(configService: ConfigService) {
    this.allowPrivateTargets = configService.get<boolean>('worker.allowPrivateTargets') ?? false;
  }

  execute(job: CheckJobPayload): Promise<CheckResultPayload> {
    return runDatabaseCheck(job, 'MongoDB', this.allowPrivateTargets, (target) =>
      this.probe(target)
    );
  }

  private async probe({ address, servername, config, timeoutMs }: DatabaseProbeTarget) {
    const hostPart = isIPv6(address) ? `[${address}]` : address;
    const client = new MongoClient(`mongodb://${hostPart}:${config.port}`, {
      directConnection: true,
      auth: config.username ? { username: config.username, password: config.password } : undefined,
      authSource: config.username ? (config.authSource ?? 'admin') : undefined,
      tls: config.tls ?? false,
      tlsAllowInvalidCertificates: config.tls ? (config.tlsSkipVerify ?? false) : undefined,
      tlsAllowInvalidHostnames: config.tls ? (config.tlsSkipVerify ?? false) : undefined,
      servername: config.tls ? servername : undefined,
      serverSelectionTimeoutMS: Math.max(Math.floor(timeoutMs * 0.9), 100),
      connectTimeoutMS: timeoutMs,
      socketTimeoutMS: timeoutMs,
      maxPoolSize: 1,
      retryReads: false,
      retryWrites: false,
      appName: 'statter-monitor',
    });

    try {
      await client.connect();
      await client.db(config.database || 'admin').command({ ping: 1 });
    } finally {
      await client.close(true).catch(() => undefined);
    }
  }
}
