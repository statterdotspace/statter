// SPDX-License-Identifier: LicenseRef-Statter-Proprietary
'use client';

import {
  Sheet,
  SheetContent,
  SheetDescription,
  SheetHeader,
  SheetTitle,
} from '@statter/ui/components/sheet';
import { Badge } from '@statter/ui/components/badge';
import {
  auditLogActionLabel,
  auditLogUserTypeLabel,
  type AuditLog,
} from '@/proprietary/entities/audit-log';
import { useDateFormatter } from '@/shared/lib/date';

interface AuditLogDetailsSheetProps {
  entry: AuditLog | null;
  onOpenChange: (open: boolean) => void;
}

const MetadataBlock = ({ title, value }: { title: string; value: unknown }) => (
  <div>
    <p className="text-xs font-medium text-muted-foreground">{title}</p>
    <pre className="mt-1 max-h-64 overflow-auto rounded-lg bg-muted p-3 text-xs whitespace-pre-wrap">
      {JSON.stringify(value, null, 2)}
    </pre>
  </div>
);

const AuditLogDetailsSheet = ({ entry, onOpenChange }: AuditLogDetailsSheetProps) => {
  const formatter = useDateFormatter();
  const metadata = (entry?.metadata ?? null) as { before?: unknown; after?: unknown } | null;

  return (
    <Sheet open={entry !== null} onOpenChange={onOpenChange}>
      <SheetContent>
        {entry ? (
          <>
            <SheetHeader>
              <SheetTitle>{auditLogActionLabel(entry.action)}</SheetTitle>
              <SheetDescription>{formatter.dateTimeSeconds(entry.createdAt)}</SheetDescription>
            </SheetHeader>
            <div className="flex flex-col gap-4 overflow-auto px-4 pb-4 text-sm">
              <div className="flex items-center gap-2">
                <Badge variant="outline">{auditLogUserTypeLabel(entry.userType)}</Badge>
                <span>{entry.userEmail ?? entry.userId ?? 'System'}</span>
              </div>

              <dl className="grid grid-cols-[auto_1fr] gap-x-3 gap-y-1.5 text-muted-foreground">
                <dt>Target</dt>
                <dd className="text-foreground">
                  {entry.targetType ? `${entry.targetType}: ` : ''}
                  {entry.targetLabel ?? entry.targetId ?? '—'}
                </dd>
                <dt>IP address</dt>
                <dd className="text-foreground">{entry.ip ?? '—'}</dd>
                <dt>User agent</dt>
                <dd className="text-foreground break-all">{entry.userAgent ?? '—'}</dd>
              </dl>

              {metadata?.before !== undefined ? (
                <MetadataBlock title="Before" value={metadata.before} />
              ) : null}
              {metadata?.after !== undefined ? (
                <MetadataBlock title="After" value={metadata.after} />
              ) : null}
              {metadata && metadata.before === undefined && metadata.after === undefined ? (
                <MetadataBlock title="Details" value={metadata} />
              ) : null}
            </div>
          </>
        ) : null}
      </SheetContent>
    </Sheet>
  );
};

export { AuditLogDetailsSheet };
