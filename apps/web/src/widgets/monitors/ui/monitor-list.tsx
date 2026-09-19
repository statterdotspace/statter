import type { Monitor } from '@/entities';
import { Skeleton } from '@statter/ui/components/skeleton';
import { MonitorListItem } from './monitor-list-item';
import {
  Empty,
  EmptyDescription,
  EmptyHeader,
  EmptyMedia,
  EmptyTitle,
} from '@statter/ui/components/empty';
import { Activity } from 'lucide-react';

interface MonitorListProps {
  isLoading: boolean;
  hasFilters?: boolean;
  monitors: Monitor[];
  workspaceSlug: string;
  selectedMonitorIds: ReadonlySet<string>;
  onToggleSelect: (monitorId: string, checked: boolean) => void;
  onEdit: (monitor: Monitor) => void;
  onDelete: (monitor: Monitor) => void;
}

const MonitorList = ({
  isLoading,
  hasFilters = false,
  monitors,
  workspaceSlug,
  selectedMonitorIds,
  onToggleSelect,
  onEdit,
  onDelete,
}: MonitorListProps) => {
  return (
    <section className="space-y-3">
      {isLoading ? (
        <div className="space-y-3">
          <Skeleton className="h-36 rounded-2xl" />
          <Skeleton className="h-36 rounded-2xl" />
          <Skeleton className="h-36 rounded-2xl" />
        </div>
      ) : (
        <>
          {monitors.length === 0 ? (
            <Empty className="md:mt-20">
              <EmptyHeader>
                <EmptyMedia variant="icon">
                  <Activity className="size-5" />
                </EmptyMedia>
                <EmptyTitle>{hasFilters ? 'No matching monitors' : 'No monitors yet'}</EmptyTitle>
                <EmptyDescription>
                  {hasFilters
                    ? 'Try another search or change your filters.'
                    : 'Create a monitor to start tracking the uptime and performance of your services.'}
                </EmptyDescription>
              </EmptyHeader>
            </Empty>
          ) : (
            <div className="space-y-3">
              {monitors.map((monitor) => (
                <MonitorListItem
                  key={monitor.id}
                  monitor={monitor}
                  workspaceSlug={workspaceSlug}
                  isSelected={selectedMonitorIds.has(monitor.id)}
                  onToggleSelect={onToggleSelect}
                  onEdit={onEdit}
                  onDelete={onDelete}
                />
              ))}
            </div>
          )}
        </>
      )}
    </section>
  );
};

export { MonitorList };
