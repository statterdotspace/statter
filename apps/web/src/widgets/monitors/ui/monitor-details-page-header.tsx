import Link from 'next/link';
import {
  Breadcrumb,
  BreadcrumbItem,
  BreadcrumbLink,
  BreadcrumbList,
  BreadcrumbPage,
  BreadcrumbSeparator,
} from '@statter/ui/components/breadcrumb';

interface MonitorDetailsPageHeaderProps {
  workspaceSlug: string;
  /** Absent while the monitor could not be found — the trail ends in "Not found". */
  monitorName?: string;
}

const MonitorDetailsPageHeader = ({
  workspaceSlug,
  monitorName,
}: MonitorDetailsPageHeaderProps) => {
  return (
    <Breadcrumb className="min-w-0">
      <BreadcrumbList className="flex-nowrap gap-1 text-xs sm:text-sm">
        <BreadcrumbItem className="shrink-0">
          <BreadcrumbLink render={<Link href={`/${workspaceSlug}/monitors`} />}>
            Monitors
          </BreadcrumbLink>
        </BreadcrumbItem>
        <BreadcrumbSeparator />
        <BreadcrumbItem className="min-w-0">
          <BreadcrumbPage className="truncate">{monitorName ?? 'Not found'}</BreadcrumbPage>
        </BreadcrumbItem>
      </BreadcrumbList>
    </Breadcrumb>
  );
};

export { MonitorDetailsPageHeader };
