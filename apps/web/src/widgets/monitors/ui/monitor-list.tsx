import type { Monitor } from '@/entities';
import type { ListViewMode } from '@/entities/workspace-preferences';
import { Skeleton } from '@statter/ui/components/skeleton';
import { MonitorListItem } from './monitor-list-item';
import { MonitorTable } from './monitor-table';
import {
  Empty,
  EmptyDescription,
  EmptyHeader,
  EmptyMedia,
  EmptyTitle,
} from '@statter/ui/components/empty';
import { Activity, Bell, Globe, Check } from 'lucide-react';
import { EmptyIllustration } from '@/shared/ui/empty-illustration';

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
}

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
}: MonitorListProps) => {
  return (
    <section className="space-y-3">
      {isLoading ? (
        <div className="space-y-3">
          {Array.from({ length: 10 }).map((_, index) => (
            <Skeleton key={index} className="h-22.5 rounded-2xl" />
          ))}
        </div>
      ) : (
        <>
          {monitors.length === 0 ? (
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
            </Empty>
          ) : viewMode === 'rows' ? (
            <MonitorTable
              monitors={monitors}
              workspaceSlug={workspaceSlug}
              displayProperties={displayProperties}
              selectedMonitorIds={selectedMonitorIds}
              onToggleSelect={onToggleSelect}
              onEdit={onEdit}
              onDelete={onDelete}
            />
          ) : (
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
          )}
        </>
      )}
    </section>
  );
};

export { MonitorList };
