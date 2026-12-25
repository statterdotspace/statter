'use client';

import Link from 'next/link';
import type { ComponentProps } from 'react';
import { Megaphone } from 'lucide-react';
import { Button } from '@statter/ui/components/button';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuGroup,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuTrigger,
} from '@statter/ui/components/dropdown-menu';
import { statusPagePublishHref } from '@/shared/config';
import { usePublishTargets } from '../model/use-publish-targets';

interface PublishToStatusPageButtonProps {
  incidentId: string;
  monitorId: string;
  workspaceSlug: string;
  variant?: ComponentProps<typeof Button>['variant'];
  size?: ComponentProps<typeof Button>['size'];
  className?: string;
  label?: string;
}

const PublishToStatusPageButton = ({
  incidentId,
  monitorId,
  workspaceSlug,
  variant = 'outline',
  size = 'sm',
  className,
  label = 'Publish to status page',
}: PublishToStatusPageButtonProps) => {
  const { statusPages, isLoading } = usePublishTargets();

  if (isLoading) {
    return (
      <Button variant={variant} size={size} className={className} disabled>
        <Megaphone className="size-4" />
        {label}
      </Button>
    );
  }

  if (statusPages.length === 0) {
    return (
      <Button
        variant={variant}
        size={size}
        className={className}
        nativeButton={false}
        title="Create a status page to publish incidents on"
        render={<Link href={`/${workspaceSlug}/status`} />}
      >
        <Megaphone className="size-4" />
        {label}
      </Button>
    );
  }

  if (statusPages.length === 1) {
    return (
      <Button
        variant={variant}
        size={size}
        className={className}
        nativeButton={false}
        render={
          <Link
            href={statusPagePublishHref({
              workspaceSlug,
              statusPageId: statusPages[0].id,
              incidentId,
              monitorId,
            })}
          />
        }
      >
        <Megaphone className="size-4" />
        {label}
      </Button>
    );
  }

  return (
    <DropdownMenu>
      <DropdownMenuTrigger render={<Button variant={variant} size={size} className={className} />}>
        <Megaphone className="size-4" />
        {label}
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end" className="min-w-52">
        <DropdownMenuGroup>
          <DropdownMenuLabel>Publish on</DropdownMenuLabel>
          {statusPages.map((statusPage) => (
            <DropdownMenuItem
              key={statusPage.id}
              render={
                <Link
                  href={statusPagePublishHref({
                    workspaceSlug,
                    statusPageId: statusPage.id,
                    incidentId,
                    monitorId,
                  })}
                />
              }
            >
              <span className="truncate">{statusPage.name}</span>
            </DropdownMenuItem>
          ))}
        </DropdownMenuGroup>
      </DropdownMenuContent>
    </DropdownMenu>
  );
};

export { PublishToStatusPageButton };
