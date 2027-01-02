import { WorkspacePlan } from '@statter/database';
import { AuditLogCapabilities } from '../types';
import { AUDIT_LOG_CAPABILITIES } from '../constants/audit-log-capabilities.constant';

export const getAuditLogCapabilities = (
  plan: WorkspacePlan | null | undefined
): AuditLogCapabilities =>
  AUDIT_LOG_CAPABILITIES[plan as WorkspacePlan] ?? AUDIT_LOG_CAPABILITIES[WorkspacePlan.FREE];
