// SPDX-License-Identifier: LicenseRef-Statter-Proprietary
'use client';

import { Download, Loader2 } from 'lucide-react';
import { Button } from '@statter/ui/components/button';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from '@statter/ui/components/dropdown-menu';
import type { AuditLogFilters } from '@/proprietary/entities/audit-log';
import { useExportAuditLog } from '../model/use-export-audit-log';

interface ExportAuditLogButtonProps {
  filters: AuditLogFilters;
}

const ExportAuditLogButton = ({ filters }: ExportAuditLogButtonProps) => {
  const { exportLog, isExporting } = useExportAuditLog(filters);

  return (
    <DropdownMenu>
      <DropdownMenuTrigger
        render={<Button variant="outline" disabled={isExporting} className="font-normal" />}
      >
        {isExporting ? <Loader2 className="animate-spin" /> : <Download />}
        Export
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end">
        <DropdownMenuItem onClick={() => exportLog('csv')}>Export as CSV</DropdownMenuItem>
        <DropdownMenuItem onClick={() => exportLog('json')}>Export as JSON</DropdownMenuItem>
      </DropdownMenuContent>
    </DropdownMenu>
  );
};

export { ExportAuditLogButton };
