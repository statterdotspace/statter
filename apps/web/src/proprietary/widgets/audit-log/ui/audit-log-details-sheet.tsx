// SPDX-License-Identifier: LicenseRef-Statter-Proprietary
'use client';

import {
  Sheet,
  SheetContent,
  SheetDescription,
  SheetHeader,
  SheetTitle,
} from '@statter/ui/components/sheet';
import { PropertyList, PropertyRow, PropertySection } from '@/shared/ui/property-list';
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
    <p className="px-2 text-xs font-medium text-muted-foreground">{title}</p>
    <pre className="mt-1 max-h-64 overflow-auto rounded-md border border-border bg-muted/40 p-3 font-mono text-xs whitespace-pre-wrap">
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
            <div className="flex flex-col gap-4 overflow-auto px-2 pb-4 text-sm">
              <PropertySection title="Properties">
                <PropertyList>
                  <PropertyRow label="Actor">
                    <span className="truncate" title={entry.userEmail ?? entry.userId ?? 'System'}>
                      {entry.userEmail ?? entry.userId ?? 'System'}
                    </span>
                  </PropertyRow>
                  <PropertyRow label="Actor type">
                    {auditLogUserTypeLabel(entry.userType)}
                  </PropertyRow>
                  <PropertyRow label="Target">
                    <span className="truncate">
                      {entry.targetType ? `${entry.targetType}: ` : ''}
                      {entry.targetLabel ?? entry.targetId ?? '—'}
                    </span>
                  </PropertyRow>
                  <PropertyRow label="IP address">
                    <span className="font-mono text-xs">{entry.ip ?? '—'}</span>
                  </PropertyRow>
                  <PropertyRow label="User agent" className="items-start py-1.5">
                    <span className="text-xs break-all">{entry.userAgent ?? '—'}</span>
                  </PropertyRow>
                </PropertyList>
              </PropertySection>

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
