import { Module } from '@nestjs/common';
import { ConfigModule } from '@nestjs/config';
import { TypeOrmModule } from '@nestjs/typeorm';
import { serverConfig } from '@statter/config';
import { CheckOrm, CheckRollupDailyOrm, DatabaseModule, MonitorOrm } from '@statter/database';
import { RabbitMqModule } from '@statter/rabbitmq';
import { ScheduleModule } from '@nestjs/schedule';
import { RabbitMqPublisherService } from './rabbitmq-publisher.service';
import { MonitorDispatchService } from './monitor-dispatch.service';
import { CheckRollupService } from './check-rollup.service';
import { CheckPruneService } from './check-prune.service';

@Module({
  imports: [
    ConfigModule.forRoot({ isGlobal: true, load: serverConfig }),
    ScheduleModule.forRoot(),
    DatabaseModule,
    TypeOrmModule.forFeature([MonitorOrm, CheckOrm, CheckRollupDailyOrm]),
    RabbitMqModule,
  ],
  // Dispatch runs every minute; the two retention jobs run once a night.
  providers: [
    RabbitMqPublisherService,
    MonitorDispatchService,
    CheckRollupService,
    CheckPruneService,
  ],
})
export class AppModule {}
