'use client';

import { useState } from 'react';
import { BellOff, PlusIcon, SendHorizonal, Trash2, Check, ArrowBigUpDash } from 'lucide-react';
import {
  notificationChannelDefs,
  notificationTargetSummary,
  type CreateNotificationPayload,
  type NotificationChannel,
  type NotificationChannelDef,
  type NotificationConfig,
} from '@/entities';
import { Badge } from '@statter/ui/components/badge';
import { Button } from '@statter/ui/components/button';
import { cn } from '@statter/ui/lib/utils';
import { Masonry } from '@/shared/ui/masonry';
import {
  DiscordIcon,
  MailIcon,
  MicrosoftTeamsIcon,
  OpsGenieIcon,
  PagerDutyIcon,
  SlackIcon,
  TelegramIcon,
  WebhookIcon,
} from '@/shared/ui/icons';
import { ConnectChannelDialog } from './connect-channel-dialog';
import { Card } from '@statter/ui/components';

type ChannelIcon = React.ComponentType<React.SVGProps<SVGSVGElement>>;

const channelIcons: Partial<Record<NotificationChannel, ChannelIcon>> = {
  email: MailIcon,
  telegram: TelegramIcon,
  slack: SlackIcon,
  discord: DiscordIcon,
  teams: MicrosoftTeamsIcon,
  webhook: WebhookIcon,
  pagerduty: PagerDutyIcon,
  opsgenie: OpsGenieIcon,
};

interface NotificationsListProps {
  notifications: NotificationConfig[];
  isLoading: boolean;
  onConnect: (payload: CreateNotificationPayload) => Promise<unknown>;
  onConnectTelegram: () => Promise<void>;
  onConnectSlack: () => Promise<void>;
  onDisconnect: (id: string) => void;
  onTest: (id: string) => void;
  isConnecting: boolean;
  isDisconnecting: boolean;
  testingId: string | null;
}

/**
 * A workspace may hold several destinations per channel — the payments Slack
 * channel and the marketing one are different places routing rules aim at.
 * Each channel is one card in the grid; its border turns on once at least one
 * destination of that channel is connected.
 */
export const NotificationsList = ({
  notifications,
  isLoading,
  onConnect,
  onConnectTelegram,
  onConnectSlack,
  onDisconnect,
  onTest,
  isConnecting,
  isDisconnecting,
  testingId,
}: NotificationsListProps) => {
  const [activeDef, setActiveDef] = useState<NotificationChannelDef | null>(null);

  const handleAdd = (def: NotificationChannelDef) => {
    // Slack and Telegram hand off to their own connect flows.
    if (def.channel === 'telegram') {
      void onConnectTelegram();
      return;
    }
    if (def.channel === 'slack') {
      void onConnectSlack();
      return;
    }
    setActiveDef(def);
  };

  // Group connected destinations by channel so each card owns its own list.
  const destinationsByChannel = notifications.reduce<
    Partial<Record<NotificationChannel, NotificationConfig[]>>
  >((acc, notification) => {
    (acc[notification.channel] ??= []).push(notification);
    return acc;
  }, {});

  if (isLoading) {
    return (
      <Masonry base={1} sm={2} lg={3}>
        {Array.from({ length: 6 }).map((_, index) => (
          <div
            key={index}
            className="h-28 animate-pulse rounded-xl border border-border bg-muted/40"
          />
        ))}
      </Masonry>
    );
  }

  return (
    <>
      <Masonry base={1} sm={2} lg={3}>
        {notificationChannelDefs.map((def) => {
          const Icon = channelIcons[def.channel];
          const destinations = destinationsByChannel[def.channel] ?? [];
          const isConnected = destinations.length > 0;

          return (
            <Card
              key={def.channel}
              className={cn(
                'group flex flex-col rounded-xl border bg-card p-4 transition-colors',
                isConnected
                  ? 'border-primary/50 bg-primary/5 dark:border-primary/40 dark:bg-primary/10'
                  : 'border-dashed border-border hover:border-foreground/30 hover:bg-muted/40'
              )}
            >
              <div className="flex items-start gap-3">
                {Icon ? (
                  <span
                    className={cn(
                      'flex size-10 shrink-0 items-center justify-center rounded-full border transition-colors',
                      isConnected
                        ? 'border-primary/40 bg-primary/10 text-primary dark:bg-primary/40 dark:text-primary'
                        : 'border-border text-muted-foreground'
                    )}
                    aria-hidden="true"
                  >
                    <Icon className="size-5" />
                  </span>
                ) : null}
                <div className="min-w-0 flex-1">
                  <div className="flex items-center gap-2">
                    <p className="text-sm font-semibold text-foreground">{def.label}</p>
                  </div>
                  <p className="mt-0.5 text-xs text-muted-foreground">{def.description}</p>
                </div>
              </div>

              {isConnected ? (
                <ul className="mt-3 space-y-1.5 border-t border-primary/20 pt-3">
                  {destinations.map((notification) => (
                    <li
                      key={notification.id}
                      className="flex items-center gap-2 rounded-lg bg-background/60 px-3 py-2.5"
                    >
                      <div className="min-w-0 flex-1">
                        <div className="flex flex-wrap items-center gap-1.5">
                          <p className="truncate text-sm font-medium text-foreground">
                            {notification.name ?? def.label}
                          </p>
                          {notification.quietHours?.enabled ? (
                            <span
                              aria-label="Quiet hours"
                              title={`Quiet ${notification.quietHours.start}–${notification.quietHours.end} (${notification.quietHours.timezone})`}
                            >
                              <BellOff className="size-3 text-indigo-500" />
                            </span>
                          ) : null}
                          {!notification.enabled ? (
                            <Badge
                              variant="outline"
                              className="border-border text-muted-foreground"
                            >
                              Off
                            </Badge>
                          ) : null}
                        </div>
                        <p className="truncate text-xs text-muted-foreground">
                          {notificationTargetSummary(notification.channel, notification.config)}
                        </p>
                      </div>
                      <Button
                        variant="ghost"
                        size="icon-lg"
                        onClick={() => onTest(notification.id)}
                        disabled={testingId === notification.id}
                        title="Send a test notification"
                      >
                        <SendHorizonal className="size-3.5" />
                      </Button>
                      <Button
                        variant="ghost"
                        size="icon-lg"
                        className="text-destructive hover:bg-destructive/10 hover:text-destructive"
                        onClick={() => onDisconnect(notification.id)}
                        disabled={isDisconnecting}
                        title="Disconnect"
                      >
                        <Trash2 className="size-3.5" />
                      </Button>
                    </li>
                  ))}
                </ul>
              ) : null}

              <Button
                variant={isConnected ? 'ghost' : 'secondary'}
                size="sm"
                className="mt-3 w-full"
                onClick={() => handleAdd(def)}
              >
                <PlusIcon className="size-3.5" />
                {isConnected ? 'Add another' : 'Connect'}
              </Button>
            </Card>
          );
        })}
      </Masonry>

      <ConnectChannelDialog
        open={Boolean(activeDef)}
        onOpenChange={(open) => !open && setActiveDef(null)}
        channelDef={activeDef}
        onConnect={onConnect}
        isLoading={isConnecting}
      />
    </>
  );
};
