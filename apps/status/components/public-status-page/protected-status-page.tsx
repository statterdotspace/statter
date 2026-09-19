'use client';

import { useQuery } from '@tanstack/react-query';
import { AxiosError } from 'axios';
import { Skeleton } from '@statter/ui/components/skeleton';
import type { StatusPageAccessInfo } from '@/lib/status-page';
import { statusPageKeys } from '@/lib/status-page';
import { publicStatusPageApi } from '@/lib/api';
import { PasswordGate } from './password-gate';
import { StatusPageView } from './status-page-view';

interface ProtectedStatusPageProps {
  slug: string;
  access: StatusPageAccessInfo;
}

/**
 * Loads a restricted page from the browser rather than during SSR.
 *
 * Both restriction kinds depend on the visitor, not on our server: the unlock
 * cookie is stored for the API's origin and only the browser will send it, and
 * an IP allowlist has to see the visitor's address, not the Next server's.
 */
const ProtectedStatusPage = ({ slug, access }: ProtectedStatusPageProps) => {
  const query = useQuery({
    queryKey: statusPageKeys.publicSnapshot(slug),
    queryFn: () => publicStatusPageApi.getSnapshot(slug),
    retry: false,
    refetchInterval: 60_000,
  });

  if (query.isLoading) {
    return (
      <div className="mx-auto flex max-w-3xl flex-col gap-4 px-4 py-10">
        <Skeleton className="h-16 w-full rounded-xl" />
        <Skeleton className="h-64 w-full rounded-xl" />
      </div>
    );
  }

  if (query.isError) {
    const status =
      query.error instanceof AxiosError ? query.error.response?.status : undefined;

    if (status === 401) {
      return <PasswordGate slug={slug} access={access} />;
    }

    return (
      <div className="flex min-h-screen items-center justify-center px-4 text-center">
        <div>
          <h1 className="text-lg font-semibold">{access.name}</h1>
          <p className="mt-1 text-sm text-neutral-600">
            {status === 403
              ? 'This status page is only available from approved networks.'
              : 'This status page could not be loaded.'}
          </p>
        </div>
      </div>
    );
  }

  if (!query.data) return null;

  return <StatusPageView snapshot={query.data} slug={slug} />;
};

export { ProtectedStatusPage };
