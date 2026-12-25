'use client';

import Link from 'next/link';
import {
  ExternalLink,
  Globe,
  MoreHorizontal,
  ShieldCheck,
  Trash2,
  Activity,
  Link2,
  Check,
} from 'lucide-react';
import { useInstanceConfig } from '@/entities/instance';
import type { StatusPage } from '@/entities/status-page';
import { Badge } from '@statter/ui/components/badge';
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
import { SearchFilters } from '@/shared/ui/search-filters';
import { Skeleton } from '@statter/ui/components/skeleton';
import { CreateStatusPageDialog, PlanGate } from '@/features/status-page';
import { useStatusPagesList } from '../model/use-status-pages-list';
import { EmptyIllustration } from '@/shared/ui/empty-illustration';

interface StatusPagesListProps {
  workspaceSlug: string;
}

const StatusPagesList = ({ workspaceSlug }: StatusPagesListProps) => {
  const list = useStatusPagesList();

  return (
    <div className="flex flex-col gap-4">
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
          <ul className="flex flex-col gap-2">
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
          <div className="flex flex-col gap-2">
            {[0, 1, 2].map((key) => (
              <Skeleton key={key} className="h-20 w-full rounded-xl" />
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
          <ul className="flex flex-col gap-2">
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
    <li>
      <div className="p-2 bg-zinc-50 border border-neutral-200 rounded-xl">
        <div className="flex items-center justify-between gap-4 rounded-lg px-4 py-3 shadow-md shadow-foreground/7.5 bg-background">
          <Link href={editorHref} className="flex min-w-0 flex-1 flex-col gap-1">
            <div className="flex items-center gap-2">
              <span className="truncate font-medium">{statusPage.name}</span>
              <Badge variant={statusPage.isPublished ? 'default' : 'outline'}>
                {statusPage.isPublished ? 'Published' : 'Draft'}
              </Badge>
              {statusPage.visibility !== 'public' ? (
                <Badge variant="secondary" className="gap-1">
                  <ShieldCheck className="size-3" />
                  {statusPage.visibility === 'password' ? 'Password' : 'IP restricted'}
                </Badge>
              ) : null}
            </div>
            <span className="text-muted-foreground truncate text-xs">
              {statusPage.customDomain
                ? `${statusPage.customDomain} · ${statusPage.domainStatus}`
                : `/status/${statusPage.slug}`}
            </span>
          </Link>

          <div className="flex items-center gap-1">
            <Button
              variant="ghost"
              size="icon-sm"
              nativeButton={false}
              render={<Link href={publicHref} target="_blank" rel="noreferrer" />}
            >
              <ExternalLink className="size-4" />
            </Button>
            <DropdownMenu>
              <DropdownMenuTrigger render={<Button variant="ghost" size="icon-sm" />}>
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
        </div>
      </div>
    </li>
  );
};

export { StatusPagesList };
