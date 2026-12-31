'use client';

import Link from 'next/link';
import { Copy, Link2, MoreHorizontal } from 'lucide-react';
import { PublishToStatusPageButton } from '@/features/incident';
import type { Incident } from '@/entities/incident';
import {
  Breadcrumb,
  BreadcrumbItem,
  BreadcrumbLink,
  BreadcrumbList,
  BreadcrumbPage,
  BreadcrumbSeparator,
} from '@statter/ui/components/breadcrumb';
import { Button } from '@statter/ui/components/button';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from '@statter/ui/components/dropdown-menu';
import { getIncidentShortId, useIncidentDetailsView } from '../model/use-incident-details-view';

interface IncidentDetailsPageHeaderProps {
  workspaceSlug: string;
  /** Absent while the incident could not be found — only the breadcrumb renders. */
  incident?: Incident;
}

const IncidentDetailsHeaderActions = ({
  incident,
  workspaceSlug,
}: {
  incident: Incident;
  workspaceSlug: string;
}) => {
  const view = useIncidentDetailsView(incident);

  return (
    <div className="flex shrink-0 items-center gap-1.5">
      <PublishToStatusPageButton
        incidentId={incident.id}
        monitorId={incident.monitorId}
        workspaceSlug={workspaceSlug}
        variant="default"
        size="sm"
        label="Publish"
        className="gap-1.5"
      />
      <Button variant="outline" size="sm" className="gap-1.5" onClick={view.copyLink}>
        <Link2 className="size-4" />
        Share
      </Button>
      <DropdownMenu>
        <DropdownMenuTrigger
          render={
            <Button variant="outline" size="icon-sm" aria-label="More actions">
              <MoreHorizontal className="size-4" />
            </Button>
          }
        />
        <DropdownMenuContent align="end">
          <DropdownMenuItem onClick={view.copyLink}>
            <Link2 className="size-3.5" />
            Copy link
          </DropdownMenuItem>
          <DropdownMenuItem onClick={view.copyId}>
            <Copy className="size-3.5" />
            Copy incident ID
          </DropdownMenuItem>
          <DropdownMenuItem>Export timeline</DropdownMenuItem>
        </DropdownMenuContent>
      </DropdownMenu>
    </div>
  );
};

const IncidentDetailsBreadcrumb = ({ incident, workspaceSlug }: IncidentDetailsPageHeaderProps) => (
  <Breadcrumb className="min-w-0">
    <BreadcrumbList className="flex-nowrap gap-1 text-xs sm:text-sm">
      <BreadcrumbItem className="shrink-0">
        <BreadcrumbLink render={<Link href={`/${workspaceSlug}/incidents`} />}>
          Incidents
        </BreadcrumbLink>
      </BreadcrumbItem>
      <BreadcrumbSeparator />
      {incident ? (
        <>
          <BreadcrumbItem className="min-w-0">
            <BreadcrumbLink
              className="truncate"
              render={<Link href={`/${workspaceSlug}/monitors/${incident.monitorId}`} />}
            >
              {incident.monitor.name}
            </BreadcrumbLink>
          </BreadcrumbItem>
          <BreadcrumbSeparator />
          <BreadcrumbItem className="shrink-0">
            <BreadcrumbPage className="font-mono text-xs">
              {getIncidentShortId(incident.id)}
            </BreadcrumbPage>
          </BreadcrumbItem>
        </>
      ) : (
        <BreadcrumbItem>
          <BreadcrumbPage>Not found</BreadcrumbPage>
        </BreadcrumbItem>
      )}
    </BreadcrumbList>
  </Breadcrumb>
);

const IncidentDetailsPageHeader = ({ workspaceSlug, incident }: IncidentDetailsPageHeaderProps) => (
  <div className="flex min-w-0 flex-1 items-center justify-between gap-3">
    <IncidentDetailsBreadcrumb incident={incident} workspaceSlug={workspaceSlug} />
    {incident ? (
      <IncidentDetailsHeaderActions incident={incident} workspaceSlug={workspaceSlug} />
    ) : null}
  </div>
);

export { IncidentDetailsPageHeader };
