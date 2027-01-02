import { WorkspacePlan } from '@statter/database';
import { AuditLogCapabilities } from '../types';

export const AUDIT_LOG_CAPABILITIES: Record<WorkspacePlan, AuditLogCapabilities> = {
  [WorkspacePlan.FREE]: {
    enabled: false,
    retentionDays: 0,
    export: false,
  },
  [WorkspacePlan.PREMIUM]: {
    enabled: false,
    retentionDays: 0,
    export: false,
  },
  [WorkspacePlan.BUSINESS]: {
    enabled: false,
    retentionDays: 0,
    export: false,
  },
  [WorkspacePlan.ENTERPRISE]: {
    enabled: true,
    retentionDays: 365,
    export: true,
  },
};
