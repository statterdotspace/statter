// SPDX-License-Identifier: LicenseRef-Statter-Proprietary
import { Injectable, Logger } from '@nestjs/common';
import { OnEvent } from '@nestjs/event-emitter';
import { AuditLogService } from '../audit-log.service';
import { AUDIT_RECORD_EVENT, AuditRecordEvent } from '../../../core/audit/audit-record.event';

@Injectable()
export class AuditLogListener {
  private readonly logger = new Logger(AuditLogListener.name);

  constructor(private readonly auditLogService: AuditLogService) {}

  @OnEvent(AUDIT_RECORD_EVENT)
  async handleAuditRecord(event: AuditRecordEvent): Promise<void> {
    try {
      await this.auditLogService.create(event);
    } catch (error) {
      this.logger.error(`Failed to write audit log for action=${event.action}`, error);
    }
  }
}
