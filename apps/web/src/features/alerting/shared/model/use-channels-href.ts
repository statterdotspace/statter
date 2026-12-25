'use client';

import { useParams } from 'next/navigation';

/** Notification channels live on their own page; alerting links there when it needs one. */
export const useChannelsHref = () => {
  const params = useParams<{ workspaceSlug: string }>();
  return params?.workspaceSlug ? `/${params.workspaceSlug}/notifications` : '/';
};
