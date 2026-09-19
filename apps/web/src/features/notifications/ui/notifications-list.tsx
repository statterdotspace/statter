'use client';

import {
  Empty,
  EmptyHeader,
  EmptyMedia,
  EmptyTitle,
  EmptyDescription,
} from '@statter/ui/components/empty';

import { useState } from 'react';
import { BellOff, PlusIcon, SendHorizonal, Trash2, Bell } from 'lucide-react';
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

  const labelFor = (channel: NotificationChannel) =>
    notificationChannelDefs.find((def) => def.channel === channel)?.label ?? channel;

  return (
    <>
      <div className="space-y-6">
        <section className="space-y-3">
          <h4 className="text-xs font-medium text-neutral-500 uppercase tracking-wide">
            Connected destinations
          </h4>

          {isLoading &&
            Array.from({ length: 3 }).map((_, index) => (
              <div
                key={index}
                className="p-2 h-22 animate-pulse bg-zinc-50 border border-neutral-200 rounded-xl"
              />
            ))}

          {!isLoading && notifications.length === 0 && (
            <Empty>
              <EmptyHeader>
                <EmptyMedia variant="icon">
                  <Bell className="size-5" />
                </EmptyMedia>
                <EmptyTitle>No destinations yet</EmptyTitle>
                <EmptyDescription>
                  Connect a notification channel to receive incident alerts.
                </EmptyDescription>
              </EmptyHeader>
            </Empty>
          )}

          {!isLoading &&
            !!notifications.length &&
            notifications.map((notification) => {
              const Icon = channelIcons[notification.channel];

              return (
                <div
                  key={notification.id}
                  className="p-2 bg-zinc-50 border border-neutral-200 rounded-xl"
                >
                  <div className="flex flex-wrap items-center gap-3 rounded-2xl px-4 py-3 transition-colors shadow-md bg-background shadow-foreground/7.5">
                    {Icon ? (
                      <span
                        className="mt-0.5 flex size-11 shrink-0 items-center justify-center rounded-full border border-neutral-200"
                        aria-hidden="true"
                      >
                        <Icon className="size-5" />
                      </span>
                    ) : null}
                    <div className="min-w-0 flex-1 space-y-1.5 py-0.5">
                      <div className="flex flex-wrap items-center gap-2">
                        <p className="wrap-break-word text-base leading-tight font-semibold text-neutral-900">
                          {notification.name ?? labelFor(notification.channel)}
                        </p>
                        <Badge variant="outline" className="border-neutral-200 text-neutral-600">
                          {labelFor(notification.channel)}
                        </Badge>
                        {notification.quietHours?.enabled ? (
                          <Badge
                            variant="outline"
                            className="border-indigo-200 bg-indigo-50 text-indigo-700"
                            title={`Quiet ${notification.quietHours.start}–${notification.quietHours.end} (${notification.quietHours.timezone})`}
                          >
                            <BellOff className="mr-1 size-3" />
                            Quiet hours
                          </Badge>
                        ) : null}
                        {!notification.enabled ? (
                          <Badge variant="outline" className="border-neutral-200 text-neutral-500">
                            Disabled
                          </Badge>
                        ) : null}
                      </div>
                      <p className="truncate text-xs text-neutral-500">
                        {notificationTargetSummary(notification.channel, notification.config)}
                      </p>
                    </div>

                    <div className="flex w-full flex-wrap items-center justify-end gap-1 sm:w-auto">
                      <Button
                        variant="secondary"
                        size="icon-lg"
                        onClick={() => onTest(notification.id)}
                        disabled={testingId === notification.id}
                        title="Send a test notification"
                      >
                        <SendHorizonal className="size-4" />
                      </Button>
                      <Button
                        variant="destructive"
                        size="icon-lg"
                        onClick={() => onDisconnect(notification.id)}
                        disabled={isDisconnecting}
                      >
                        <Trash2 className="size-4" />
                      </Button>
                    </div>
                  </div>
                </div>
              );
            })}
        </section>

        <section className="space-y-3">
          <h4 className="text-xs font-medium text-neutral-500 uppercase tracking-wide">
            Add a destination
          </h4>
          <div className="grid grid-cols-3 gap-3">
            {notificationChannelDefs.map((def) => {
              const Icon = channelIcons[def.channel];

              return (
                <button
                  key={def.channel}
                  type="button"
                  onClick={() => handleAdd(def)}
                  className="p-2 bg-zinc-50 border border-neutral-200 rounded-xl"
                >
                  <span className="flex items-start gap-3 rounded-2xl px-4 py-3 text-left transition-all bg-background hover:bg-background/0 hover:shadow-none shadow-md shadow-foreground/7.5">
                    {Icon ? (
                      <span
                        className="mt-0.5 flex size-11 shrink-0 items-center justify-center rounded-full border border-neutral-200"
                        aria-hidden="true"
                      >
                        <Icon className="size-5" />
                      </span>
                    ) : null}
                    <span className="min-w-0 flex-1 space-y-1.5 py-0.5">
                      <span className="block text-base leading-tight font-semibold text-neutral-900">
                        {def.label}
                      </span>
                      <span className="block text-xs text-neutral-500">{def.description}</span>
                    </span>
                  </span>
                </button>
              );
            })}
          </div>
        </section>
      </div>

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
