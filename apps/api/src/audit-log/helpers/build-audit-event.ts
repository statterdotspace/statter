import type { AuditLogAction } from '../constants/audit-log-actions.constant';
import { Request } from 'express';
import { AuditLogUserType } from '@statter/database';
import { AuditRecordEvent } from '../events/audit-record.event';

interface BuildAuditEventParams {
  workspaceId: string;
  action: AuditLogAction;
  userType?: AuditLogUserType;
  userId?: string | null;
  userEmail?: string | null;
  targetType?: string;
  targetId?: string | null;
  targetLabel?: string | null;
  metadata?: Record<string, unknown> | null;
}

export const buildAuditEvent = (
  request: Request,
  params: BuildAuditEventParams
): AuditRecordEvent => ({
  workspaceId: params.workspaceId,
  userType: params.userType ?? AuditLogUserType.USER,
  userId: params.userId ?? null,
  userEmail: params.userEmail ?? null,
  action: params.action,
  targetType: params.targetType ?? null,
  targetId: params.targetId ?? null,
  targetLabel: params.targetLabel ?? null,
  metadata: params.metadata ?? null,
  ip: request.ip ?? null,
  userAgent: request.get('user-agent') ?? null,
});
