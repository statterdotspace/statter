'use client';

import { ExternalLink } from 'lucide-react';
import Link from 'next/link';
import {
  Breadcrumb,
  BreadcrumbItem,
  BreadcrumbLink,
  BreadcrumbList,
  BreadcrumbPage,
  BreadcrumbSeparator,
} from '@statter/ui/components/breadcrumb';
import { Button } from '@statter/ui/components/button';
import { Skeleton } from '@statter/ui/components/skeleton';
import { PageHeader } from '@/shared/ui/page-wrapper';
import { Switch } from '@statter/ui/components/switch';
import { useInstanceConfig } from '@/entities/instance';
import { useStatusPage, useStatusPagePublish } from '@/features/status-page';

interface StatusPageEditorHeaderProps {
  statusPageId: string;
  workspaceSlug: string;
}

/**
 * Editor top bar, rendered into the page header so the page name, publish
 * toggle and "View" stay put while navigating between sections.
 */
const StatusPageEditorHeader = ({ statusPageId, workspaceSlug }: StatusPageEditorHeaderProps) => {
  const { statusPage } = useStatusPage(statusPageId);
  const publish = useStatusPagePublish(statusPageId);
  const { statusPageBaseUrl } = useInstanceConfig();

  const publicHref =
    statusPage?.customDomain && statusPage.domainStatus === 'active'
      ? `https://${statusPage.customDomain}`
      : `${statusPageBaseUrl}/status/${statusPage?.slug ?? ''}`;

  return (
    <PageHeader className="gap-3">
      <div className="flex min-w-0 items-center gap-3">
        <Breadcrumb className="min-w-0">
          <BreadcrumbList className="flex-nowrap gap-1 text-xs sm:text-sm">
            <BreadcrumbItem className="shrink-0">
              <BreadcrumbLink render={<Link href={`/${workspaceSlug}/status`} />}>
                Status pages
              </BreadcrumbLink>
            </BreadcrumbItem>
            <BreadcrumbSeparator />
            <BreadcrumbItem className="min-w-0">
              {statusPage ? (
                <BreadcrumbPage className="truncate font-medium">{statusPage.name}</BreadcrumbPage>
              ) : (
                <Skeleton className="h-4 w-32" />
              )}
            </BreadcrumbItem>
          </BreadcrumbList>
        </Breadcrumb>
        {statusPage ? (
          <span
            className="hidden min-w-0 truncate text-xs text-muted-foreground md:inline"
            title={publicHref}
          >
            {publicHref}
          </span>
        ) : null}
      </div>

      <div className="flex shrink-0 items-center gap-3">
        {statusPage && (
          <label className="flex items-center gap-2 text-sm">
            <Switch
              checked={statusPage.isPublished}
              onCheckedChange={(checked) => publish.setPublished(checked)}
              disabled={publish.isPending}
            />
            <span className="hidden text-muted-foreground sm:inline">
              {statusPage.isPublished ? 'Published' : 'Draft'}
            </span>
          </label>
        )}
        <Button
          variant="outline"
          className="gap-2"
          disabled={!statusPage}
          nativeButton={false}
          render={<Link href={publicHref} target="_blank" rel="noreferrer" />}
        >
          <ExternalLink className="size-4" />
          View
        </Button>
      </div>
    </PageHeader>
  );
};

export { StatusPageEditorHeader };
