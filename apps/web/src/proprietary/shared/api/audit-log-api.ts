// SPDX-License-Identifier: LicenseRef-Statter-Proprietary
import type {
  AuditLogCapabilities,
  AuditLogExportQuery,
  AuditLogListQuery,
  AuditLogListResponse,
} from '@/proprietary/entities/audit-log';
import { apiClient } from '@/shared/api';

const auditLogApi = {
  async capabilities(): Promise<AuditLogCapabilities> {
    const response = await apiClient.get<AuditLogCapabilities>('/audit-logs/capabilities');
    return response.data;
  },

  async list(query: AuditLogListQuery = {}): Promise<AuditLogListResponse> {
    const response = await apiClient.get<AuditLogListResponse>('/audit-logs', { params: query });
    return response.data;
  },

  async export(query: AuditLogExportQuery = {}): Promise<Blob> {
    const response = await apiClient.get<Blob>('/audit-logs/export', {
      params: query,
      responseType: 'blob',
    });
    return response.data;
  },
};

export { auditLogApi };
