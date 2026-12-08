import type { AuditLogAction } from '../constants/audit-log-actions.constant';
import { AuditLogUserType } from '@statter/database';

export const AUDIT_RECORD_EVENT = 'audit.record';

export interface AuditRecordEvent {
  workspaceId: string;
  userType: AuditLogUserType;
  userId?: string | null;
  userEmail?: string | null;
  action: AuditLogAction;
  targetType?: string | null;
  targetId?: string | null;
  targetLabel?: string | null;
  metadata?: Record<string, unknown> | null;
  ip?: string | null;
  userAgent?: string | null;
}
