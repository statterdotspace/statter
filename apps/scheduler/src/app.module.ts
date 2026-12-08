import { Module } from '@nestjs/common';
import { ConfigModule } from '@nestjs/config';
import { TypeOrmModule } from '@nestjs/typeorm';
import { serverConfig } from '@statter/config';
import {
  AuditLogOrm,
  CheckOrm,
  CheckRollupDailyOrm,
  DatabaseModule,
  MonitorOrm,
} from '@statter/database';
import { ScheduleModule } from '@nestjs/schedule';
import { CheckDispatchService } from './check-dispatch.service';
import { MonitorDispatchService } from './monitor-dispatch.service';
import { CheckRollupService } from './check-rollup.service';
import { CheckPruneService } from './check-prune.service';
import { AuditLogPruneService } from './audit-log-prune.service';

@Module({
  imports: [
    ConfigModule.forRoot({ isGlobal: true, load: serverConfig }),
    ScheduleModule.forRoot(),
    DatabaseModule,
    TypeOrmModule.forFeature([MonitorOrm, CheckOrm, CheckRollupDailyOrm, AuditLogOrm]),
  ],
  providers: [
    CheckDispatchService,
    MonitorDispatchService,
    CheckRollupService,
    CheckPruneService,
    AuditLogPruneService,
  ],
})
export class AppModule {}
