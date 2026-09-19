'use client';

import { upgradeHint, useStatusPageCapabilities } from '@/features/status-page';
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from '@statter/ui/components/card';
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
    <Card>
      <CardHeader>
        <CardTitle>Feeds and embeds</CardTitle>
        <CardDescription>For customers who would rather poll than subscribe.</CardDescription>
      </CardHeader>
      <CardContent className="flex flex-col gap-2">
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
      </CardContent>
    </Card>
  );
};

export { SubscriptionFeeds };
