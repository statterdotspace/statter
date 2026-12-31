'use client';

import { KeyRound, Link2, Lock, ShieldCheck } from 'lucide-react';
import { Skeleton } from '@statter/ui/components/skeleton';
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@statter/ui/components/table';
import type { ApiKey } from '@/entities/api-key';
import { SectionEmpty } from '@/shared/ui/section-empty';
import { ApiKeyItem } from './api-key-item';

interface ApiKeyListProps {
  apiKeys: ApiKey[];
  isLoading: boolean;
  onEdit: (apiKey: ApiKey) => void;
  onRevoke: (apiKey: ApiKey) => void;
  onDelete: (apiKey: ApiKey) => void;
}

const SKELETON_WIDTHS = ['w-40', 'w-32', 'w-14', 'w-16', 'w-20'];

const ApiKeyList = ({ apiKeys, isLoading, onEdit, onRevoke, onDelete }: ApiKeyListProps) => {
  if (!isLoading && apiKeys.length === 0) {
    return (
      <SectionEmpty
        icon={KeyRound}
        accents={[ShieldCheck, Link2, Lock]}
        title="No API keys yet"
        description="Create a key to drive Statter from the CLI, a CI pipeline, an inbound webhook or a cron heartbeat."
      />
    );
  }

  return (
    <div className="overflow-x-auto rounded-lg border border-border bg-background">
      <Table className="text-sm">
        <TableHeader>
          <TableRow className="hover:bg-transparent [&>th]:h-8 [&>th]:text-xs [&>th]:font-medium [&>th]:text-muted-foreground">
            <TableHead>Name</TableHead>
            <TableHead>Scopes</TableHead>
            <TableHead>Status</TableHead>
            <TableHead>Last used</TableHead>
            <TableHead>Expires</TableHead>
            <TableHead className="w-10" />
          </TableRow>
        </TableHeader>
        <TableBody>
          {isLoading
            ? Array.from({ length: 3 }).map((_, index) => (
                <TableRow key={index} className="h-10 hover:bg-transparent [&>td]:py-1.5">
                  {SKELETON_WIDTHS.map((width) => (
                    <TableCell key={width}>
                      <Skeleton className={`h-3.5 ${width}`} />
                    </TableCell>
                  ))}
                  <TableCell />
                </TableRow>
              ))
            : apiKeys.map((apiKey) => (
                <ApiKeyItem
                  key={apiKey.id}
                  apiKey={apiKey}
                  onEdit={onEdit}
                  onRevoke={onRevoke}
                  onDelete={onDelete}
                />
              ))}
        </TableBody>
      </Table>
    </div>
  );
};

export { ApiKeyList };
