// SPDX-License-Identifier: LicenseRef-Statter-Proprietary
'use client';

import { keepPreviousData, useQuery } from '@tanstack/react-query';
import { auditLogApi } from '@/proprietary/shared/api/audit-log-api';
import type { AuditLogFilters, AuditLogSort } from './types';

export const auditLogKeys = {
  all: ['audit-log'] as const,
  capabilities: () => [...auditLogKeys.all, 'capabilities'] as const,
  list: (filters: AuditLogFilters, sort: AuditLogSort, page: number, perPage: number) =>
    [...auditLogKeys.all, 'list', filters, sort, page, perPage] as const,
};

export const useAuditLogCapabilities = () =>
  useQuery({
    queryKey: auditLogKeys.capabilities(),
    queryFn: () => auditLogApi.capabilities(),
    staleTime: 5 * 60 * 1000,
  });

export const useAuditLogs = (
  filters: AuditLogFilters,
  sort: AuditLogSort,
  page: number,
  perPage: number,
  enabled = true
) =>
  useQuery({
    queryKey: auditLogKeys.list(filters, sort, page, perPage),
    queryFn: () => auditLogApi.list({ ...filters, ...sort, page, perPage }),
    placeholderData: keepPreviousData,
    enabled,
  });
