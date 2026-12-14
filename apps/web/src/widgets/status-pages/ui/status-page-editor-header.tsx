'use client';

import { ArrowLeft, ExternalLink } from 'lucide-react';
import Link from 'next/link';
import { Button } from '@statter/ui/components/button';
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
    <PageHeader>
      <div className="flex min-w-0 items-center gap-3">
        <Button
          variant="outline"
          nativeButton={false}
          render={<Link href={`/${workspaceSlug}/status`} />}
        >
          <ArrowLeft className="size-4" />
          Back
        </Button>
        <div className="min-w-0">
          <h2 className="truncate text-base leading-tight font-semibold">
            {statusPage?.name ?? 'Status page'}
          </h2>
          {statusPage && <p className="text-muted-foreground truncate text-xs">{publicHref}</p>}
        </div>
      </div>

      <div className="flex shrink-0 items-center gap-3">
        {statusPage && (
          <label className="flex items-center gap-2 text-sm">
            <Switch
              checked={statusPage.isPublished}
              onCheckedChange={(checked) => publish.setPublished(checked)}
              disabled={publish.isPending}
            />
            <span className="hidden sm:inline">Published</span>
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
