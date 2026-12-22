// SPDX-License-Identifier: LicenseRef-Statter-Proprietary
'use client';

import { useMutation } from '@tanstack/react-query';
import { toast } from 'sonner';
import { getErrorMessage } from '@/shared/api';
import { auditLogApi } from '@/proprietary/shared/api/audit-log-api';
import type { AuditLogExportFormat, AuditLogFilters } from '@/proprietary/entities/audit-log';

const saveBlob = (blob: Blob, fileName: string): void => {
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');

  link.href = url;
  link.download = fileName;
  document.body.appendChild(link);
  link.click();
  link.remove();
  URL.revokeObjectURL(url);
};

const fileName = (format: AuditLogExportFormat): string => {
  const day = new Date().toISOString().slice(0, 10);
  return `statter-audit-log-${day}.${format}`;
};

const useExportAuditLog = (filters: AuditLogFilters) => {
  const mutation = useMutation({
    mutationFn: (format: AuditLogExportFormat) => auditLogApi.export({ ...filters, format }),
    onSuccess: (blob, format) => {
      saveBlob(blob, fileName(format));
      toast.success('Audit log exported');
    },
    onError: (error) => {
      toast.error(getErrorMessage(error, 'Could not export the audit log'));
    },
  });

  return {
    exportLog: (format: AuditLogExportFormat) => mutation.mutate(format),
    isExporting: mutation.isPending,
  };
};

export { useExportAuditLog };
