export const AuditLogAction = {
  MEMBER_INVITED: 'member.invited',
  MEMBER_JOINED: 'member.joined',
  MEMBER_REMOVED: 'member.removed',
  MONITOR_CREATED: 'monitor.created',
  MONITOR_UPDATED: 'monitor.updated',
  MONITOR_DELETED: 'monitor.deleted',
  API_KEY_CREATED: 'api_key.created',
  API_KEY_REVOKED: 'api_key.revoked',
  API_KEY_DELETED: 'api_key.deleted',
  WORKSPACE_UPDATED: 'workspace.updated',
  WORKSPACE_PLAN_CHANGED: 'workspace.plan_changed',
  INTEGRATION_CONNECTED: 'integration.connected',
  INTEGRATION_UPDATED: 'integration.updated',
  INTEGRATION_DISCONNECTED: 'integration.disconnected',
  INTEGRATION_TARGET_CREATED: 'integration_target.created',
  INTEGRATION_TARGET_UPDATED: 'integration_target.updated',
  INTEGRATION_TARGET_DELETED: 'integration_target.deleted',
  INCIDENT_EXTERNAL_ISSUE_UNLINKED: 'incident_external_issue.unlinked',
} as const;

export type AuditLogAction = (typeof AuditLogAction)[keyof typeof AuditLogAction];
