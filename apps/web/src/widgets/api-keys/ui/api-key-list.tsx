'use client';

import { KeyRound } from 'lucide-react';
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
      <div className="flex flex-col gap-2">
        {Array.from({ length: 3 }).map((_, index) => (
          <Skeleton key={index} className="h-24 w-full rounded-lg" />
        ))}
      </div>
    );
  }

  if (apiKeys.length === 0) {
    return (
      <Empty>
        <EmptyHeader>
          <EmptyMedia variant="icon">
            <KeyRound className="size-5" />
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
    <ul className="flex flex-col gap-2">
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
