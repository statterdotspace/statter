import { Activity, Bell, Check, Globe, Plus } from 'lucide-react';
import type { Monitor } from '@/entities';
import type { ListViewMode } from '@/entities/workspace-preferences';
import { Button } from '@statter/ui/components/button';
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
import { MonitorListItem } from './monitor-list-item';
import { MonitorTable } from './monitor-table';

interface MonitorListProps {
  isLoading: boolean;
  hasFilters?: boolean;
  monitors: Monitor[];
  workspaceSlug: string;
  viewMode?: ListViewMode;
  displayProperties?: string[];
  selectedMonitorIds: ReadonlySet<string>;
  onToggleSelect: (monitorId: string, checked: boolean) => void;
  onEdit: (monitor: Monitor) => void;
  onDelete: (monitor: Monitor) => void;
  /** Offered in the empty state of an unfiltered list. */
  onCreate?: () => void;
}

const MonitorListSkeleton = ({ viewMode }: { viewMode: ListViewMode }) =>
  viewMode === 'rows' ? (
    <div className="divide-y divide-border overflow-hidden rounded-lg border border-border bg-background">
      {Array.from({ length: 8 }).map((_, index) => (
        <div key={index} className="flex h-11 items-center gap-3 px-3">
          <Skeleton className="size-4 rounded-sm" />
          <Skeleton className="h-3.5 w-40" />
          <Skeleton className="hidden h-3 w-32 sm:block" />
          <div className="ml-auto flex items-center gap-3">
            <Skeleton className="h-3 w-14" />
            <Skeleton className="h-3 w-20" />
            <Skeleton className="hidden h-3 w-16 md:block" />
          </div>
        </div>
      ))}
    </div>
  ) : (
    <div className="space-y-3">
      {Array.from({ length: 10 }).map((_, index) => (
        <Skeleton key={index} className="h-22.5 rounded-xl" />
      ))}
    </div>
  );

const MonitorList = ({
  isLoading,
  hasFilters = false,
  monitors,
  workspaceSlug,
  viewMode = 'cards',
  displayProperties = [],
  selectedMonitorIds,
  onToggleSelect,
  onEdit,
  onDelete,
  onCreate,
}: MonitorListProps) => {
  if (isLoading) {
    return <MonitorListSkeleton viewMode={viewMode} />;
  }

  if (monitors.length === 0) {
    return (
      <Empty className="md:mt-20">
        <EmptyHeader>
          <EmptyMedia>
            <EmptyIllustration icon={Activity} accents={[Bell, Globe, Check]} />
          </EmptyMedia>
          <EmptyTitle>{hasFilters ? 'No matching monitors' : 'No monitors yet'}</EmptyTitle>
          <EmptyDescription>
            {hasFilters
              ? 'Try another search or change your filters.'
              : 'Create a monitor to start tracking the uptime and performance of your services.'}
          </EmptyDescription>
        </EmptyHeader>
        {!hasFilters && onCreate ? (
          <EmptyContent>
            <Button className="gap-2" onClick={onCreate}>
              <Plus className="size-4" />
              Add monitor
            </Button>
          </EmptyContent>
        ) : null}
      </Empty>
    );
  }

  if (viewMode === 'rows') {
    return (
      <MonitorTable
        monitors={monitors}
        workspaceSlug={workspaceSlug}
        displayProperties={displayProperties}
        selectedMonitorIds={selectedMonitorIds}
        onToggleSelect={onToggleSelect}
        onEdit={onEdit}
        onDelete={onDelete}
      />
    );
  }

  return (
    <div className="space-y-3">
      {monitors.map((monitor) => (
        <MonitorListItem
          key={monitor.id}
          monitor={monitor}
          workspaceSlug={workspaceSlug}
          displayProperties={displayProperties}
          isSelected={selectedMonitorIds.has(monitor.id)}
          onToggleSelect={onToggleSelect}
          onEdit={onEdit}
          onDelete={onDelete}
        />
      ))}
    </div>
  );
};

export { MonitorList };
