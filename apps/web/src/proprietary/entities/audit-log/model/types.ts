// SPDX-License-Identifier: LicenseRef-Statter-Proprietary
export type AuditLogUserType = 'user' | 'api_key' | 'system' | 'sso';

export type AuditLogExportFormat = 'csv' | 'json';

export interface AuditLog {
  id: string;
  workspaceId: string;
  userType: AuditLogUserType;
  userId: string | null;
  userEmail: string | null;
  action: string;
  targetType: string | null;
  targetId: string | null;
  targetLabel: string | null;
  metadata: Record<string, unknown> | null;
  ip: string | null;
  userAgent: string | null;
  createdAt: string;
}

export interface AuditLogCapabilities {
  enabled: boolean;
  retentionDays: number;
  export: boolean;
}

export interface AuditLogFilters {
  action?: string;
  userId?: string;
  search?: string;
  from?: string;
  to?: string;
}

export type AuditLogSortField = 'createdAt' | 'action' | 'targetLabel' | 'userEmail' | 'ip';

export type AuditLogSortOrder = 'ASC' | 'DESC';

export interface AuditLogSort {
  sortBy: AuditLogSortField;
  sortOrder: AuditLogSortOrder;
}

export interface AuditLogListQuery extends AuditLogFilters, Partial<AuditLogSort> {
  page?: number;
  perPage?: number;
}

export interface AuditLogListMeta {
  page: number;
  perPage: number;
  total: number;
  totalPages: number;
}

export interface AuditLogListResponse {
  data: AuditLog[];
  meta: AuditLogListMeta;
}

export interface AuditLogExportQuery extends AuditLogFilters {
  format?: AuditLogExportFormat;
}
