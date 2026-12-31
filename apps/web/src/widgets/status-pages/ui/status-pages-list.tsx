'use client';

import Link from 'next/link';
import {
  Activity,
  Check,
  ExternalLink,
  Globe,
  Link2,
  MoreHorizontal,
  ShieldCheck,
  Trash2,
} from 'lucide-react';
import { useInstanceConfig } from '@/entities/instance';
import type { StatusPage } from '@/entities/status-page';
import { Button } from '@statter/ui/components/button';
import {
  AlertDialog,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from '@statter/ui/components/alert-dialog';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from '@statter/ui/components/dropdown-menu';
import {
  Empty,
  EmptyDescription,
  EmptyHeader,
  EmptyMedia,
  EmptyTitle,
} from '@statter/ui/components/empty';
import { EmptyIllustration } from '@/shared/ui/empty-illustration';
import { SearchFilters } from '@/shared/ui/search-filters';
import { Skeleton } from '@statter/ui/components/skeleton';
import { CreateStatusPageDialog, PlanGate } from '@/features/status-page';
import { StatusDot, type StatusDotMeta } from '@/shared/ui/list-meta';
import { useStatusPagesList } from '../model/use-status-pages-list';
import { StatusBadge } from './tabs/domain/status-badge';

const PUBLISH_META: Record<'published' | 'draft', StatusDotMeta> = {
  published: { label: 'Published', dotClass: 'bg-emerald-500', textClass: 'text-muted-foreground' },
  draft: { label: 'Draft', dotClass: 'bg-muted-foreground/40', textClass: 'text-muted-foreground' },
};

const listFrameClass = 'divide-y divide-border overflow-hidden rounded-lg border border-border';

interface StatusPagesListProps {
  workspaceSlug: string;
}

const StatusPagesList = ({ workspaceSlug }: StatusPagesListProps) => {
  const list = useStatusPagesList();

  return (
    <div className="flex flex-col gap-3">
      <SearchFilters
        search={{
          value: list.search,
          onChange: list.setSearch,
          label: 'Search status pages',
          placeholder: 'Search status pages...',
        }}
        actions={
          <CreateStatusPageDialog
            workspaceSlug={workspaceSlug}
            disabled={list.isFeatureLocked || list.hasReachedLimit}
            disabledReason={list.createDisabledReason}
          />
        }
      />

      <PlanGate
        preview={
          <ul className={listFrameClass}>
            {STATUS_PAGE_PREVIEW.map((statusPage) => (
              <StatusPageRow
                key={statusPage.id}
                statusPage={statusPage}
                workspaceSlug={workspaceSlug}
                onDelete={() => {}}
              />
            ))}
          </ul>
        }
        plan={list.isFeatureLocked ? 'Premium' : null}
        title="Status pages"
        description="Keep customers informed with a branded status page, component groups and email subscriptions."
      >
        {list.isLoading ? (
          <div className={listFrameClass}>
            {[0, 1, 2].map((key) => (
              <div key={key} className="flex h-12 items-center gap-3 px-3">
                <Skeleton className="h-3.5 w-40" />
                <Skeleton className="h-3.5 w-16" />
                <Skeleton className="ml-auto h-3.5 w-32" />
              </div>
            ))}
          </div>
        ) : list.statusPages.length === 0 ? (
          <Empty>
            <EmptyHeader>
              <EmptyMedia>
                <EmptyIllustration icon={Globe} accents={[Activity, Link2, Check]} />
              </EmptyMedia>
              <EmptyTitle>
                {list.hasFilters ? 'No matching status pages' : 'No status pages yet'}
              </EmptyTitle>
              <EmptyDescription>
                {list.hasFilters
                  ? 'Try another search or change your filters.'
                  : 'Publish a status page to keep your customers informed about service availability.'}
              </EmptyDescription>
            </EmptyHeader>
          </Empty>
        ) : (
          <ul className={listFrameClass}>
            {list.statusPages.map((statusPage) => (
              <StatusPageRow
                key={statusPage.id}
                statusPage={statusPage}
                workspaceSlug={workspaceSlug}
                onDelete={() => list.remove.requestDelete(statusPage.id)}
              />
            ))}
          </ul>
        )}
      </PlanGate>

      <AlertDialog
        open={Boolean(list.remove.pendingId)}
        onOpenChange={(open) => {
          if (!open) list.remove.cancel();
        }}
      >
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Delete this status page?</AlertDialogTitle>
            <AlertDialogDescription>
              Visitors will stop seeing it immediately. Its components, incident history and
              subscribers are removed with it.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <Button variant="outline" onClick={list.remove.cancel}>
              Cancel
            </Button>
            <Button
              variant="destructive"
              onClick={list.remove.confirm}
              disabled={list.remove.isDeleting}
            >
              {list.remove.isDeleting ? 'Deleting...' : 'Delete'}
            </Button>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
};

interface StatusPageRowProps {
  statusPage: Pick<
    StatusPage,
    'id' | 'name' | 'slug' | 'customDomain' | 'domainStatus' | 'isPublished' | 'visibility'
  >;
  workspaceSlug: string;
  onDelete: () => void;
}

const STATUS_PAGE_PREVIEW: StatusPageRowProps['statusPage'][] = [
  {
    id: 'preview-platform',
    name: 'Platform status',
    slug: 'platform',
    customDomain: null,
    domainStatus: 'none',
    isPublished: true,
    visibility: 'public',
  },
  {
    id: 'preview-api',
    name: 'API services',
    slug: 'api-services',
    customDomain: null,
    domainStatus: 'none',
    isPublished: true,
    visibility: 'public',
  },
  {
    id: 'preview-portal',
    name: 'Customer portal',
    slug: 'customer-portal',
    customDomain: null,
    domainStatus: 'none',
    isPublished: false,
    visibility: 'public',
  },
  {
    id: 'preview-infrastructure',
    name: 'Infrastructure',
    slug: 'infrastructure',
    customDomain: null,
    domainStatus: 'none',
    isPublished: true,
    visibility: 'public',
  },
  {
    id: 'preview-website',
    name: 'Public website',
    slug: 'website',
    customDomain: null,
    domainStatus: 'none',
    isPublished: false,
    visibility: 'public',
  },
];

const StatusPageRow = ({ statusPage, workspaceSlug, onDelete }: StatusPageRowProps) => {
  const editorHref = `/${workspaceSlug}/status/${statusPage.id}`;
  const { statusPageBaseUrl } = useInstanceConfig();
  const publicHref =
    statusPage.customDomain && statusPage.domainStatus === 'active'
      ? `https://${statusPage.customDomain}`
      : `${statusPageBaseUrl}/status/${statusPage.slug}`;

  return (
    <li className="group/row flex h-12 items-center gap-3 pr-1.5 pl-3 transition-colors hover:bg-muted/40">
      <Link href={editorHref} className="group/name flex min-w-0 flex-1 items-center gap-3">
        <span className="truncate text-sm font-medium text-foreground transition-colors group-hover/name:text-primary">
          {statusPage.name}
        </span>
        <StatusDot meta={PUBLISH_META[statusPage.isPublished ? 'published' : 'draft']} />
        {statusPage.visibility !== 'public' ? (
          <span className="inline-flex shrink-0 items-center gap-1 text-xs text-muted-foreground">
            <ShieldCheck className="size-3" />
            {statusPage.visibility === 'password' ? 'Password' : 'IP restricted'}
          </span>
        ) : null}
        <span className="ml-auto flex min-w-0 items-center gap-2 text-xs text-muted-foreground">
          <span className="truncate font-mono">
            {statusPage.customDomain ?? `/status/${statusPage.slug}`}
          </span>
          {statusPage.customDomain ? (
            <span className="hidden shrink-0 sm:inline-flex">
              <StatusBadge status={statusPage.domainStatus} />
            </span>
          ) : null}
        </span>
      </Link>

      <div className="flex shrink-0 items-center gap-1">
        <Button
          variant="ghost"
          size="icon-sm"
          aria-label="Open public page"
          nativeButton={false}
          render={<Link href={publicHref} target="_blank" rel="noreferrer" />}
        >
          <ExternalLink className="size-4" />
        </Button>
        <DropdownMenu>
          <DropdownMenuTrigger
            render={<Button variant="ghost" size="icon-sm" aria-label="Status page actions" />}
          >
            <MoreHorizontal className="size-4" />
          </DropdownMenuTrigger>
          <DropdownMenuContent align="end">
            <DropdownMenuItem onClick={onDelete} className="text-destructive">
              <Trash2 className="size-4" />
              Delete
            </DropdownMenuItem>
          </DropdownMenuContent>
        </DropdownMenu>
      </div>
    </li>
  );
};

export { StatusPagesList };
