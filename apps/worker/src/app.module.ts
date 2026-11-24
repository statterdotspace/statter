import { Module } from '@nestjs/common';
import { ConfigModule } from '@nestjs/config';
import { serverConfig } from '@statter/config';
import { ExecutionService } from './execution.service';
import { ResultReporterService } from './result-reporter.service';
import { HttpsCheckerService } from './checkers/https-checker.service';
import { TcpCheckerService } from './checkers/tcp-checker.service';
import { DnsCheckerService } from './checkers/dns-checker.service';
import { SslCheckerService } from './checkers/ssl-checker.service';
import { PingCheckerService } from './checkers/ping-checker.service';
import { CheckerRegistryService } from './checkers/checker-registry.service';
import { CheckRunnerService } from './check-runner.service';
import { WorkerController } from './worker.controller';
import { InternalApiKeyGuard } from './guards/internal-api-key.guard';

@Module({
  imports: [ConfigModule.forRoot({ isGlobal: true, load: serverConfig })],
  controllers: [WorkerController],
  providers: [
    CheckRunnerService,
    ExecutionService,
    ResultReporterService,
    InternalApiKeyGuard,
    HttpsCheckerService,
    TcpCheckerService,
    DnsCheckerService,
    SslCheckerService,
    PingCheckerService,
    CheckerRegistryService,
  ],
})
export class AppModule {}
