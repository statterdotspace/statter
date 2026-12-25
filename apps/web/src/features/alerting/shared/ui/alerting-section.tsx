'use client';

import type { ReactNode } from 'react';
import type { LucideIcon } from 'lucide-react';
import { Skeleton } from '@statter/ui/components/skeleton';
import {
  Empty,
  EmptyContent,
  EmptyDescription,
  EmptyHeader,
  EmptyMedia,
  EmptyTitle,
} from '@statter/ui/components/empty';
import { EmptyIllustration } from '@/shared/ui/empty-illustration';

/**
 * The frame every alerting section shares: a title, one sentence on why it
 * exists, the primary action, then the list (or its empty state).
 */
const AlertingSectionHeader = ({
  title,
  description,
  action,
}: {
  title: string;
  description: ReactNode;
  action?: ReactNode;
}) => (
  <header className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
    <div className="min-w-0 space-y-1">
      <h2 className="text-base font-semibold text-foreground">{title}</h2>
      <p className="max-w-2xl text-sm text-muted-foreground">{description}</p>
    </div>
    {action ? <div className="flex shrink-0 items-center gap-2">{action}</div> : null}
  </header>
);

/** Rows of the same height as the real ones, so nothing jumps when data lands. */
const AlertingListSkeleton = ({ rows = 3 }: { rows?: number }) => (
  <div className="flex flex-col gap-2" aria-busy="true" aria-label="Loading">
    {Array.from({ length: rows }).map((_, index) => (
      <div
        key={index}
        className="flex h-[4.5rem] items-center gap-3 rounded-xl border border-border bg-card px-4"
      >
        <Skeleton className="size-9 rounded-lg" />
        <div className="flex flex-1 flex-col gap-2">
          <Skeleton className="h-3.5 w-48" />
          <Skeleton className="h-3 w-80 max-w-full" />
        </div>
      </div>
    ))}
  </div>
);

const AlertingEmptyState = ({
  icon,
  accents,
  title,
  description,
  action,
}: {
  icon: LucideIcon;
  accents: [LucideIcon, LucideIcon, LucideIcon];
  title: string;
  description: ReactNode;
  action?: ReactNode;
}) => (
  <Empty className="border border-dashed border-border">
    <EmptyHeader>
      <EmptyMedia>
        <EmptyIllustration icon={icon} accents={accents} />
      </EmptyMedia>
      <EmptyTitle>{title}</EmptyTitle>
      <EmptyDescription>{description}</EmptyDescription>
    </EmptyHeader>
    {action ? <EmptyContent>{action}</EmptyContent> : null}
  </Empty>
);

export { AlertingEmptyState, AlertingListSkeleton, AlertingSectionHeader };
