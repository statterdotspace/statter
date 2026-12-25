'use client';

import type { StatusPageSubscriberChannel } from '@/entities/status-page';
import { useStatusPageSubscribers } from '@/features/status-page';
import { useDateFormatter } from '@/shared/lib/date';
import { Badge } from '@statter/ui/components/badge';
import { Button } from '@statter/ui/components/button';
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from '@statter/ui/components/card';
import {
  Empty,
  EmptyDescription,
  EmptyHeader,
  EmptyMedia,
  EmptyTitle,
} from '@statter/ui/components/empty';
import {
  Select,
  SelectContent,
  SelectGroup,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@statter/ui/components/select';
import { Trash2, Users } from 'lucide-react';
import { EmptyIllustration } from '@/shared/ui/empty-illustration';

const CHANNEL_LABEL: Record<StatusPageSubscriberChannel, string> = {
  email: 'Email',
  slack: 'Slack',
  telegram: 'Telegram',
};

interface SubscriberListProps {
  subscribers: ReturnType<typeof useStatusPageSubscribers>;
}

const SubscriberList = ({ subscribers }: SubscriberListProps) => {
  const formatter = useDateFormatter();
  return (
    <Card>
      <CardHeader>
        <CardTitle>
          Subscribers
          <span className="text-muted-foreground ml-2 text-sm font-normal">
            {subscribers.confirmedCount} confirmed of {subscribers.total}
          </span>
        </CardTitle>
        <CardDescription>
          Addresses are masked — you can remove an entry but not read it.
        </CardDescription>
      </CardHeader>
      <CardContent className="flex flex-col gap-3">
        <Select
          items={{ all: 'All channels', ...CHANNEL_LABEL }}
          value={subscribers.channel}
          onValueChange={(value) => {
            if (value !== null)
              subscribers.setChannel(value as StatusPageSubscriberChannel | 'all');
          }}
        >
          <SelectTrigger className="w-full max-w-48" aria-label="Filter by channel">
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

        {subscribers.subscribers.length === 0 ? (
          <Empty>
            <EmptyHeader>
              <EmptyMedia>
                <EmptyIllustration icon={Users} />
              </EmptyMedia>
              <EmptyTitle>
                {subscribers.channel !== 'all' ? 'No matching subscribers' : 'No subscribers yet'}
              </EmptyTitle>
              <EmptyDescription>
                {subscribers.channel !== 'all'
                  ? 'Change your filters to see more results.'
                  : 'Publish the status page so visitors can subscribe to updates.'}
              </EmptyDescription>
            </EmptyHeader>
          </Empty>
        ) : (
          <ul className="flex flex-col gap-1">
            {subscribers.subscribers.map((subscriber) => (
              <li
                key={subscriber.id}
                className="flex items-center justify-between gap-2 rounded-lg border px-3 py-2"
              >
                <div className="flex min-w-0 items-center gap-2">
                  <Badge variant="outline">{CHANNEL_LABEL[subscriber.channel]}</Badge>
                  <span className="truncate font-mono text-xs">{subscriber.target}</span>
                  <Badge variant={subscriber.status === 'confirmed' ? 'secondary' : 'outline'}>
                    {subscriber.status}
                  </Badge>
                </div>
                <div className="flex items-center gap-2">
                  <span className="text-muted-foreground hidden text-xs sm:inline">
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
      </CardContent>
    </Card>
  );
};

export { SubscriberList };
