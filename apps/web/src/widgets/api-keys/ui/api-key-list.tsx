'use client';

import { KeyRound, ShieldCheck, Link2, Lock } from 'lucide-react';
import {
  Empty,
  EmptyDescription,
  EmptyHeader,
  EmptyMedia,
  EmptyTitle,
} from '@statter/ui/components/empty';
import { Skeleton } from '@statter/ui/components/skeleton';
import type { ApiKey } from '@/entities/api-key';
import { ApiKeyItem } from './api-key-item';
import { EmptyIllustration } from '@/shared/ui/empty-illustration';

interface ApiKeyListProps {
  apiKeys: ApiKey[];
  isLoading: boolean;
  onEdit: (apiKey: ApiKey) => void;
  onRevoke: (apiKey: ApiKey) => void;
  onDelete: (apiKey: ApiKey) => void;
}

const ApiKeyList = ({ apiKeys, isLoading, onEdit, onRevoke, onDelete }: ApiKeyListProps) => {
  if (isLoading) {
    return (
      <div className="divide-y divide-border rounded-lg border border-border">
        {Array.from({ length: 3 }).map((_, index) => (
          <div key={index} className="flex items-center justify-between gap-4 px-4 py-3">
            <div className="flex flex-col gap-2">
              <Skeleton className="h-4 w-48" />
              <Skeleton className="h-3 w-64" />
            </div>
            <Skeleton className="size-8 rounded-xl" />
          </div>
        ))}
      </div>
    );
  }

  if (apiKeys.length === 0) {
    return (
      <Empty>
        <EmptyHeader>
          <EmptyMedia>
            <EmptyIllustration icon={KeyRound} accents={[ShieldCheck, Link2, Lock]} />
          </EmptyMedia>
          <EmptyTitle>No API keys yet</EmptyTitle>
          <EmptyDescription>
            Create a key to drive Statter from the CLI, a CI pipeline, an inbound webhook or a cron
            heartbeat.
          </EmptyDescription>
        </EmptyHeader>
      </Empty>
    );
  }

  return (
    <ul className="divide-y divide-border overflow-hidden rounded-lg border border-border bg-card">
      {apiKeys.map((apiKey) => (
        <ApiKeyItem
          key={apiKey.id}
          apiKey={apiKey}
          onEdit={onEdit}
          onRevoke={onRevoke}
          onDelete={onDelete}
        />
      ))}
    </ul>
  );
};

export { ApiKeyList };
