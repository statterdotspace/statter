import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { MonitorOrm } from '@statter/database';
import { CheckModule } from '../check/check.module';
import { ApiKeyModule } from '../api-key/api-key.module';
import { HeartbeatController } from './heartbeat.controller';
import { HeartbeatService } from './heartbeat.service';
import { HeartbeatOverdueRunner } from './heartbeat-overdue.runner';
import { HeartbeatTokenGuard } from './guards/heartbeat-token.guard';
import { HeartbeatMonitorGuard } from './guards/heartbeat-monitor.guard';

@Module({
  imports: [TypeOrmModule.forFeature([MonitorOrm]), CheckModule, ApiKeyModule],
  controllers: [HeartbeatController],
  providers: [
    HeartbeatService,
    HeartbeatOverdueRunner,
    HeartbeatTokenGuard,
    HeartbeatMonitorGuard,
  ],
  exports: [HeartbeatService],
})
export class HeartbeatModule {}
