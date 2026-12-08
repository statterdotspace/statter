import { Injectable } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { Client } from 'pg';
import { CheckJobPayload, CheckResultPayload } from '@statter/utils';
import { DatabaseProbeTarget, runDatabaseCheck } from '../lib/database-check';
import { Checker } from './checker.interface';

@Injectable()
export class PostgresCheckerService implements Checker {
  readonly type = 'postgres';
  private readonly allowPrivateTargets: boolean;

  constructor(configService: ConfigService) {
    this.allowPrivateTargets = configService.get<boolean>('worker.allowPrivateTargets') ?? false;
  }

  execute(job: CheckJobPayload): Promise<CheckResultPayload> {
    return runDatabaseCheck(job, 'Postgres', this.allowPrivateTargets, (target) =>
      this.probe(target)
    );
  }

  private async probe({ address, servername, config, timeoutMs }: DatabaseProbeTarget) {
    const client = new Client({
      host: address,
      port: config.port,
      user: config.username,
      password: config.password,
      database: config.database,
      connectionTimeoutMillis: timeoutMs,
      query_timeout: timeoutMs,
      statement_timeout: timeoutMs,
      application_name: 'statter-monitor',
      ssl: config.tls ? { servername, rejectUnauthorized: !config.tlsSkipVerify } : false,
    });
    client.on('error', () => undefined);

    try {
      await client.connect();
      await client.query('SELECT 1');
    } finally {
      await client.end().catch(() => undefined);
    }
  }
}
