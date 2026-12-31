'use client';

import type {
  StatusPageSubscriberChannel,
  StatusPageSubscriberStatus,
} from '@/entities/status-page';
import { useStatusPageSubscribers } from '@/features/status-page';
import { useDateFormatter } from '@/shared/lib/date';
import { StatusDot, type StatusDotMeta } from '@/shared/ui/list-meta';
import { SectionEmpty } from '@/shared/ui/section-empty';
import { SettingsSection } from '@/shared/ui/settings-layout';
import { Button } from '@statter/ui/components/button';
import {
  Select,
  SelectContent,
  SelectGroup,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@statter/ui/components/select';
import { Trash2, Users } from 'lucide-react';

const CHANNEL_LABEL: Record<StatusPageSubscriberChannel, string> = {
  email: 'Email',
  slack: 'Slack',
  telegram: 'Telegram',
};

const SUBSCRIBER_STATUS_META: Record<StatusPageSubscriberStatus, StatusDotMeta> = {
  confirmed: { label: 'confirmed', dotClass: 'bg-emerald-500', textClass: 'text-muted-foreground' },
  pending: { label: 'pending', dotClass: 'bg-amber-500', textClass: 'text-muted-foreground' },
  unsubscribed: {
    label: 'unsubscribed',
    dotClass: 'bg-muted-foreground/40',
    textClass: 'text-muted-foreground',
  },
};

interface SubscriberListProps {
  subscribers: ReturnType<typeof useStatusPageSubscribers>;
}

const SubscriberList = ({ subscribers }: SubscriberListProps) => {
  const formatter = useDateFormatter();
  const isFiltered = subscribers.channel !== 'all';

  return (
    <SettingsSection
      flush
      title={
        <>
          Subscribers
          <span className="text-xs font-normal text-muted-foreground tabular-nums">
            {subscribers.confirmedCount} confirmed of {subscribers.total}
          </span>
        </>
      }
      description="Addresses are masked — you can remove an entry but not read it."
      action={
        <Select
          items={{ all: 'All channels', ...CHANNEL_LABEL }}
          value={subscribers.channel}
          onValueChange={(value) => {
            if (value !== null)
              subscribers.setChannel(value as StatusPageSubscriberChannel | 'all');
          }}
        >
          <SelectTrigger className="w-full min-w-40 max-w-48" aria-label="Filter by channel">
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            <SelectGroup>
              <SelectItem value="all">All channels</SelectItem>
              {Object.entries(CHANNEL_LABEL).map(([value, label]) => (
                <SelectItem key={value} value={value}>
                  {label}
                </SelectItem>
              ))}
            </SelectGroup>
          </SelectContent>
        </Select>
      }
    >
      {subscribers.subscribers.length === 0 ? (
        <SectionEmpty
          icon={Users}
          title={isFiltered ? 'No matching subscribers' : 'No subscribers yet'}
          description={
            isFiltered
              ? 'Change your filters to see more results.'
              : 'Publish the status page so visitors can subscribe to updates.'
          }
        />
      ) : (
        <ul className="divide-y divide-border overflow-hidden rounded-lg border border-border">
          {subscribers.subscribers.map((subscriber) => (
            <li
              key={subscriber.id}
              className="flex h-10 items-center justify-between gap-3 px-3 text-sm transition-colors hover:bg-muted/40"
            >
              <div className="flex min-w-0 items-center gap-3">
                <span className="w-16 shrink-0 text-xs text-muted-foreground">
                  {CHANNEL_LABEL[subscriber.channel]}
                </span>
                <span className="truncate font-mono text-xs text-foreground">
                  {subscriber.target}
                </span>
              </div>
              <div className="flex shrink-0 items-center gap-3">
                <StatusDot meta={SUBSCRIBER_STATUS_META[subscriber.status]} />
                <span className="hidden w-24 text-right text-xs text-muted-foreground tabular-nums sm:inline">
                  {formatter.date(subscriber.createdAt)}
                </span>
                <Button
                  variant="ghost"
                  size="icon-sm"
                  className="text-destructive"
                  onClick={() => subscribers.removeSubscriber(subscriber.id)}
                  aria-label="Remove subscriber"
                >
                  <Trash2 className="size-4" />
                </Button>
              </div>
            </li>
          ))}
        </ul>
      )}
    </SettingsSection>
  );
};

export { SubscriberList };
