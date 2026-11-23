'use client';

import { useMutation } from '@tanstack/react-query';
import { toast } from 'sonner';
import { analyticsApi, getErrorMessage } from '@/shared/api';
import { formatInTimezone, UTC_TIMEZONE } from '@/shared/lib/date';
import type { DateRangeValue } from '@/shared/lib/date-range';

export interface ExportSlaReportScope {
  range: DateRangeValue;
  tagId?: string;
  monitorId?: string;
  domain?: string;
}

const reportFileName = (range: DateRangeValue): string => {
  const day = (value: Date): string => formatInTimezone(value, 'dateInput', UTC_TIMEZONE);

  return `statter-sla-${day(range.from)}-${day(range.to)}.csv`;
};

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

const useExportSlaReport = (scope: ExportSlaReportScope) => {
  const mutation = useMutation({
    mutationFn: () =>
      analyticsApi.slaReportCsv({
        from: scope.range.from.toISOString(),
        to: scope.range.to.toISOString(),
        tagId: scope.tagId,
        monitorId: scope.monitorId,
        domain: scope.domain,
      }),
    onSuccess: (blob) => {
      saveBlob(blob, reportFileName(scope.range));
      toast.success('SLA report exported');
    },
    onError: (error) => {
      toast.error(getErrorMessage(error, 'Could not export the SLA report'));
    },
  });

  return {
    exportReport: () => mutation.mutate(),
    isExporting: mutation.isPending,
  };
};

export { useExportSlaReport };
