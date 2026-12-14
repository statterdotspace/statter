import { Module } from '@nestjs/common';
import { ConfigModule } from '@nestjs/config';
import { TypeOrmModule } from '@nestjs/typeorm';
import { serverConfig } from '@statter/config';
import {
  AuditLogOrm,
  CheckOrm,
  CheckRollupDailyOrm,
  DatabaseModule,
  InstanceLicenseOrm,
  IntegrationDeliveryOrm,
  MonitorOrm,
} from '@statter/database';
import { ScheduleModule } from '@nestjs/schedule';
import { EditionService } from './edition.service';
import { CheckDispatchService } from './check-dispatch.service';
import { MonitorDispatchService } from './monitor-dispatch.service';
import { CheckRollupService } from './check-rollup.service';
import { CheckPruneService } from './check-prune.service';
import { AuditLogPruneService } from './audit-log-prune.service';
import { IntegrationDeliveryPruneService } from './integration-delivery-prune.service';

@Module({
  imports: [
    ConfigModule.forRoot({ isGlobal: true, load: serverConfig }),
    ScheduleModule.forRoot(),
    DatabaseModule,
    TypeOrmModule.forFeature([
      MonitorOrm,
      CheckOrm,
      CheckRollupDailyOrm,
      AuditLogOrm,
      IntegrationDeliveryOrm,
      InstanceLicenseOrm,
    ]),
  ],
  providers: [
    EditionService,
    CheckDispatchService,
    MonitorDispatchService,
    CheckRollupService,
    CheckPruneService,
    AuditLogPruneService,
    IntegrationDeliveryPruneService,
  ],
})
export class AppModule {}
