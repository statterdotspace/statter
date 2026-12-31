'use client';

import { upgradeHint, useStatusPageCapabilities } from '@/features/status-page';
import { SettingsSection } from '@/shared/ui/settings-layout';
import { Mail, Rss, Users } from 'lucide-react';
import { CopyRow } from './copy-row';

interface SubscriptionFeedsProps {
  rssUrl: string;
  badgeUrl: string;
  publicUrl: string;
  capabilities: ReturnType<typeof useStatusPageCapabilities>['capabilities'];
}

const SubscriptionFeeds = ({
  rssUrl,
  badgeUrl,
  publicUrl,
  capabilities,
}: SubscriptionFeedsProps) => {
  return (
    <SettingsSection
      title="Feeds and embeds"
      description="For customers who would rather poll than subscribe."
    >
      <CopyRow
        icon={<Rss className="size-4" />}
        label="RSS feed"
        value={rssUrl}
        locked={!capabilities?.rssFeed}
        lockPlan={upgradeHint(capabilities, 'rssFeed')}
      />
      <CopyRow
        icon={<Mail className="size-4" />}
        label="Status badge"
        value={badgeUrl}
        locked={!capabilities?.embeds}
        lockPlan={upgradeHint(capabilities, 'embeds')}
      />
      <CopyRow
        icon={<Users className="size-4" />}
        label="Public page"
        value={publicUrl}
        locked={false}
        lockPlan={null}
      />
    </SettingsSection>
  );
};

export { SubscriptionFeeds };
