'use client';

import { Download, Loader2 } from 'lucide-react';
import { Button } from '@statter/ui/components/button';
import { useExportSlaReport, type ExportSlaReportScope } from '../model/use-export-sla-report';

type ExportSlaReportButtonProps = ExportSlaReportScope;

const ExportSlaReportButton = (scope: ExportSlaReportButtonProps) => {
  const { exportReport, isExporting } = useExportSlaReport(scope);

  return (
    <Button
      variant="outline"
      onClick={exportReport}
      disabled={isExporting}
      className="gap-1.5 font-normal"
    >
      {isExporting ? (
        <Loader2 className="size-4 animate-spin" />
      ) : (
        <Download className="size-4 text-muted-foreground" />
      )}
      Export SLA report
    </Button>
  );
};

export { ExportSlaReportButton };
