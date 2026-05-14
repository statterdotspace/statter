import type { Incident } from '@/entities/incident';
import { Skeleton } from '@/shared/ui/skeleton';
import { IncidentListItem } from './incident-list-item';

interface IncidentListProps {
  isLoading: boolean;
  incidents: Incident[];
  workspaceSlug: string;
}

const IncidentList = ({ isLoading, incidents, workspaceSlug }: IncidentListProps) => {
  return (
    <section className="space-y-3">
      {isLoading ? (
        <div className="space-y-3">
          <Skeleton className="h-32 rounded-2xl" />
          <Skeleton className="h-32 rounded-2xl" />
          <Skeleton className="h-32 rounded-2xl" />
        </div>
      ) : (
        <>
          {incidents.length === 0 ? (
            <div className="rounded-2xl border border-dashed border-neutral-300 px-4 py-10 text-center text-sm text-neutral-500">
              No incidents found.
            </div>
          ) : (
            <div className="space-y-3">
              {incidents.map((incident) => (
                <IncidentListItem
                  key={incident.id}
                  incident={incident}
                  workspaceSlug={workspaceSlug}
                />
              ))}
            </div>
          )}
        </>
      )}
    </section>
  );
};

export { IncidentList };
