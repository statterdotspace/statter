// SPDX-License-Identifier: LicenseRef-Statter-Proprietary
import { Injectable } from '@nestjs/common';
import { EventEmitter2, OnEvent } from '@nestjs/event-emitter';
import { AuditLogUserType } from '@statter/database';
import {
  WORKSPACE_PLAN_CHANGED_EVENT,
  WorkspacePlanChangedEvent,
} from '../../../billing/events/workspace-plan-changed.event';
import { AUDIT_RECORD_EVENT, AuditRecordEvent } from '../../../core/audit/audit-record.event';
import { AuditLogAction } from '../../../core/audit/audit-log-actions.constant';

@Injectable()
export class AuditLogPlanChangedListener {
  constructor(private readonly eventEmitter: EventEmitter2) {}

  @OnEvent(WORKSPACE_PLAN_CHANGED_EVENT)
  handlePlanChanged(event: WorkspacePlanChangedEvent): void {
    this.eventEmitter.emit(AUDIT_RECORD_EVENT, {
      workspaceId: event.workspaceId,
      userType: AuditLogUserType.SYSTEM,
      action: AuditLogAction.WORKSPACE_PLAN_CHANGED,
      targetType: 'workspace',
      targetId: event.workspaceId,
      metadata: { plan: event.plan },
    } satisfies AuditRecordEvent);
  }
}
