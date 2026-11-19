import { Injectable } from '@nestjs/common';
import { CheckJobPayload } from '@statter/utils';
import { Checker } from './checker.interface';
import { HttpsCheckerService } from './https-checker.service';
import { TcpCheckerService } from './tcp-checker.service';
import { DnsCheckerService } from './dns-checker.service';
import { SslCheckerService } from './ssl-checker.service';
import { PingCheckerService } from './ping-checker.service';

@Injectable()
export class CheckerRegistryService {
  private readonly checkerByType = new Map<string, Checker>();

  constructor(
    httpsCheckerService: HttpsCheckerService,
    tcpCheckerService: TcpCheckerService,
    dnsCheckerService: DnsCheckerService,
    sslCheckerService: SslCheckerService,
    pingCheckerService: PingCheckerService
  ) {
    this.checkerByType.set('https', httpsCheckerService);
    this.checkerByType.set('http', httpsCheckerService);
    this.checkerByType.set('tcp', tcpCheckerService);
    this.checkerByType.set('dns', dnsCheckerService);
    this.checkerByType.set('ssl', sslCheckerService);
    this.checkerByType.set('ping', pingCheckerService);
  }

  resolve(job: CheckJobPayload): Checker | null {
    return this.checkerByType.get(job.type) ?? null;
  }
}
