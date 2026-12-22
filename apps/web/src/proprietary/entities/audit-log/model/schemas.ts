// SPDX-License-Identifier: LicenseRef-Statter-Proprietary
import { z } from 'zod';
import type { AuditLogUserType, AuditLogExportFormat } from './types';

export const auditLogUserTypeSchema = z.enum(['user', 'api_key', 'system', 'sso']);

export const auditLogExportFormatSchema = z.enum(['csv', 'json']);

export const AUDIT_LOG_USER_TYPE_LABELS: Record<AuditLogUserType, string> = {
  user: 'User',
  api_key: 'API key',
  system: 'System',
  sso: 'SSO',
};

export const auditLogUserTypeLabel = (userType: AuditLogUserType): string =>
  AUDIT_LOG_USER_TYPE_LABELS[userType];

export const AUDIT_LOG_ACTIONS = {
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
} as const;

export type AuditLogActionName = (typeof AUDIT_LOG_ACTIONS)[keyof typeof AUDIT_LOG_ACTIONS];

export const AUDIT_LOG_EXPORT_FORMATS: readonly AuditLogExportFormat[] = ['csv', 'json'];

export const auditLogActionLabel = (action: string): string => {
  const [, verbPart] = action.split('.');
  const subject = action.split('.')[0]?.replace(/_/g, ' ') ?? action;
  const verb = verbPart?.replace(/_/g, ' ') ?? '';

  if (!verb) return subject;

  return `${subject.charAt(0).toUpperCase()}${subject.slice(1)} ${verb}`;
};
