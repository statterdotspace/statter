import { Injectable } from '@nestjs/common';
import { CheckJobPayload } from '@statter/utils';
import { Checker } from './checker.interface';
import { HttpsCheckerService } from './https-checker.service';
import { TcpCheckerService } from './tcp-checker.service';
import { DnsCheckerService } from './dns-checker.service';
import { SslCheckerService } from './ssl-checker.service';
import { PingCheckerService } from './ping-checker.service';
import { PostgresCheckerService } from './postgres-checker.service';
import { MysqlCheckerService } from './mysql-checker.service';
import { MongodbCheckerService } from './mongodb-checker.service';
import { RedisCheckerService } from './redis-checker.service';

@Injectable()
export class CheckerRegistryService {
  private readonly checkerByType = new Map<string, Checker>();

  constructor(
    httpsCheckerService: HttpsCheckerService,
    tcpCheckerService: TcpCheckerService,
    dnsCheckerService: DnsCheckerService,
    sslCheckerService: SslCheckerService,
    pingCheckerService: PingCheckerService,
    postgresCheckerService: PostgresCheckerService,
    mysqlCheckerService: MysqlCheckerService,
    mongodbCheckerService: MongodbCheckerService,
    redisCheckerService: RedisCheckerService
  ) {
    this.checkerByType.set('https', httpsCheckerService);
    this.checkerByType.set('http', httpsCheckerService);
    this.checkerByType.set('tcp', tcpCheckerService);
    this.checkerByType.set('dns', dnsCheckerService);
    this.checkerByType.set('ssl', sslCheckerService);
    this.checkerByType.set('ping', pingCheckerService);
    this.checkerByType.set('postgres', postgresCheckerService);
    this.checkerByType.set('mysql', mysqlCheckerService);
    this.checkerByType.set('mongodb', mongodbCheckerService);
    this.checkerByType.set('redis', redisCheckerService);
  }

  resolve(job: CheckJobPayload): Checker | null {
    return this.checkerByType.get(job.type) ?? null;
  }
}
