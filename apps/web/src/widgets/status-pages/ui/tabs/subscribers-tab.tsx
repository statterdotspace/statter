'use client';

import {
  useStatusPage,
  useStatusPageCapabilities,
  useStatusPageSubscribers,
} from '@/features/status-page';
import { ENV_CONFIG } from '@/shared/config';
import { Skeleton } from '@statter/ui/components/skeleton';
import { SubscriptionSettings } from './subscribers/subscription-settings';
import { SubscriptionFeeds } from './subscribers/subscription-feeds';
import { SubscriberList } from './subscribers/subscriber-list';

interface SubscribersTabProps {
  statusPageId: string;
}

const SubscribersTab = ({ statusPageId }: SubscribersTabProps) => {
  const subscribers = useStatusPageSubscribers(statusPageId);
  const { statusPage, update, isSaving } = useStatusPage(statusPageId);
  const { capabilities } = useStatusPageCapabilities();

  if (subscribers.isLoading || !statusPage) {
    return <Skeleton className="h-72 w-full rounded-xl" />;
  }

  const publicUrl =
    statusPage.customDomain && statusPage.domainStatus === 'active'
      ? `https://${statusPage.customDomain}`
      : `${ENV_CONFIG.API_ORIGIN.replace(/\/api$/, '')}/status/${statusPage.slug}`;

  const rssUrl = `${ENV_CONFIG.API_URL}/public/status-pages/${statusPage.slug}/feed.rss`;
  const badgeUrl = `${ENV_CONFIG.API_URL}/public/status-pages/${statusPage.slug}/badge.svg`;

  return (
    <div className="flex max-w-3xl mx-auto flex-col gap-4">
      <SubscriptionSettings
        statusPage={statusPage}
        update={update}
        isSaving={isSaving}
        capabilities={capabilities}
      />

      <SubscriptionFeeds
        rssUrl={rssUrl}
        badgeUrl={badgeUrl}
        publicUrl={publicUrl}
        capabilities={capabilities}
      />

      <SubscriberList subscribers={subscribers} />
    </div>
  );
};

export { SubscribersTab };
