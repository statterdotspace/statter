// SPDX-License-Identifier: LicenseRef-Statter-Proprietary
import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { AuditLogOrm } from '@statter/database';
import { WorkspaceModule } from '../../workspace/workspace.module';
import { AuditLogController } from './audit-log.controller';
import { AuditLogService } from './audit-log.service';
import { AuditLogPlanGuard } from './guards/audit-log-plan.guard';
import { AuditLogListener } from './listeners/audit-log.listener';
import { AuditLogPlanChangedListener } from './listeners/audit-log-plan-changed.listener';

@Module({
  imports: [TypeOrmModule.forFeature([AuditLogOrm]), WorkspaceModule],
  controllers: [AuditLogController],
  providers: [AuditLogService, AuditLogPlanGuard, AuditLogListener, AuditLogPlanChangedListener],
})
export class AuditLogModule {}
