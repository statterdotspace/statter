import { WorkspacePlan } from '@statter/database';
import { COMMUNITY_TIER, EntitlementTier, AuditLogCapabilities } from '../types';

export const AUDIT_LOG_CAPABILITIES: Record<EntitlementTier, AuditLogCapabilities> = {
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
  [COMMUNITY_TIER]: {
    enabled: false,
    retentionDays: 0,
    export: false,
  },
};
