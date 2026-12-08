import { Injectable } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { connect, Socket } from 'net';
import { Connection, createConnection } from 'mysql2/promise';
import { CheckJobPayload, CheckResultPayload } from '@statter/utils';
import { DatabaseProbeTarget, runDatabaseCheck } from '../lib/database-check';
import { Checker } from './checker.interface';

@Injectable()
export class MysqlCheckerService implements Checker {
  readonly type = 'mysql';
  private readonly allowPrivateTargets: boolean;

  constructor(configService: ConfigService) {
    this.allowPrivateTargets = configService.get<boolean>('worker.allowPrivateTargets') ?? false;
  }

  execute(job: CheckJobPayload): Promise<CheckResultPayload> {
    return runDatabaseCheck(job, 'MySQL', this.allowPrivateTargets, (target) => this.probe(target));
  }

  private async probe({ address, servername, config, timeoutMs }: DatabaseProbeTarget) {
    let connection: Connection | null = null;
    let socket = null as Socket | null;

    try {
      connection = await createConnection({
        host: servername ?? address,
        port: config.port,
        stream: () => (socket = connect(config.port, address)),
        user: config.username,
        password: config.password,
        database: config.database,
        connectTimeout: timeoutMs,
        ssl: config.tls
          ? { rejectUnauthorized: !config.tlsSkipVerify, verifyIdentity: !config.tlsSkipVerify }
          : undefined,
      });
      connection.on('error', () => undefined);
      await connection.query({ sql: 'SELECT 1', timeout: timeoutMs });
    } finally {
      connection?.destroy();
      socket?.destroy();
    }
  }
}
