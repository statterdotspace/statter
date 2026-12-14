'use client';

import { useState } from 'react';
import { useParams } from 'next/navigation';
import { UpgradeLink } from '@/entities/instance';
import { PlusIcon, Settings2, Sparkles } from 'lucide-react';
import {
  notificationChannelDefs,
  type CreateNotificationPayload,
  type NotificationChannel,
  type NotificationChannelDef,
  type NotificationConfig,
  type UpdateNotificationPayload,
} from '@/entities';
import { Button, buttonVariants } from '@statter/ui/components/button';
import { cn } from '@statter/ui/lib/utils';
import {
  DiscordIcon,
  GoogleChatIcon,
  MailIcon,
  MattermostIcon,
  MicrosoftTeamsIcon,
  OpsGenieIcon,
  PagerDutyIcon,
  RocketChatIcon,
  RootlyIcon,
  SlackIcon,
  SplunkOnCallIcon,
  SquadcastIcon,
  TelegramIcon,
  WebhookIcon,
  ZulipIcon,
} from '@/shared/ui/icons';
import { ConnectChannelDialog } from './connect-channel-dialog';
import { EmailDestinationsDialog } from './email-destinations-dialog';
import type { EmailDestinationsDiff } from '../model/use-notifications';
import { Card } from '@statter/ui/components';

type ChannelIcon = React.ComponentType<React.SVGProps<SVGSVGElement>>;

const channelIcons: Partial<Record<NotificationChannel, ChannelIcon>> = {
  email: MailIcon,
  telegram: TelegramIcon,
  slack: SlackIcon,
  discord: DiscordIcon,
  teams: MicrosoftTeamsIcon,
  google_chat: GoogleChatIcon,
  mattermost: MattermostIcon,
  rocketchat: RocketChatIcon,
  zulip: ZulipIcon,
  webhook: WebhookIcon,
  pagerduty: PagerDutyIcon,
  opsgenie: OpsGenieIcon,
  splunk_oncall: SplunkOnCallIcon,
  squadcast: SquadcastIcon,
  rootly: RootlyIcon,
};

interface NotificationsListProps {
  notifications: NotificationConfig[];
  isLoading: boolean;
  /** Channels the workspace's plan does not include — shown behind an upgrade. */
  lockedChannels: NotificationChannel[];
  onConnect: (payload: CreateNotificationPayload) => Promise<unknown>;
  onConnectTelegram: () => Promise<void>;
  onConnectSlack: () => Promise<void>;
  onUpdate: (id: string, payload: UpdateNotificationPayload) => Promise<unknown>;
  onDisconnect: (id: string) => Promise<unknown>;
  onSaveEmails: (diff: EmailDestinationsDiff) => Promise<unknown>;
  onTest: (id: string) => Promise<unknown>;
  isTesting: boolean;
  isConnecting: boolean;
  isUpdating: boolean;
  isDisconnecting: boolean;
  isSavingEmails: boolean;
}

/**
 * Each channel is one card in the grid; its border turns on once at least one
 * destination of that channel is connected. The card itself stays compact —
 * all destinations, their settings and removal live inside the dialog the
 * Connect / Edit button opens, so every card is the same height.
 */
export const NotificationsList = ({
  notifications,
  isLoading,
  lockedChannels,
  onConnect,
  onConnectTelegram,
  onConnectSlack,
  onUpdate,
  onDisconnect,
  onSaveEmails,
  onTest,
  isTesting,
  isConnecting,
  isUpdating,
  isDisconnecting,
  isSavingEmails,
}: NotificationsListProps) => {
  const { workspaceSlug } = useParams<{ workspaceSlug: string }>();
  // The non-email channel whose connect/edit form is open, and the destination
  // being edited (null while connecting a fresh one).
  const [activeDef, setActiveDef] = useState<NotificationChannelDef | null>(null);
  const [editing, setEditing] = useState<NotificationConfig | null>(null);
  const [emailOpen, setEmailOpen] = useState(false);

  // Group connected destinations by channel so each card knows its own state.
  const destinationsByChannel = notifications.reduce<
    Partial<Record<NotificationChannel, NotificationConfig[]>>
  >((acc, notification) => {
    (acc[notification.channel] ??= []).push(notification);
    return acc;
  }, {});

  const handlePrimary = (def: NotificationChannelDef, destinations: NotificationConfig[]) => {
    const isConnected = destinations.length > 0;

    if (def.channel === 'email') {
      setEmailOpen(true);
      return;
    }

    if (!isConnected) {
      // Slack and Telegram hand off to their own connect flows.
      if (def.channel === 'telegram') {
        void onConnectTelegram();
        return;
      }
      if (def.channel === 'slack') {
        void onConnectSlack();
        return;
      }
      setEditing(null);
      setActiveDef(def);
      return;
    }

    // Connected: edit the destination in place (one per channel in the new model).
    setEditing(destinations[0] ?? null);
    setActiveDef(def);
  };

  const closeFormDialog = (open: boolean) => {
    if (open) return;
    setActiveDef(null);
    setEditing(null);
  };

  if (isLoading) {
    return (
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
        {Array.from({ length: 6 }).map((_, index) => (
          <div
            key={index}
            className="h-32 animate-pulse rounded-xl border border-border bg-muted/40"
          />
        ))}
      </div>
    );
  }

  return (
    <>
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
        {notificationChannelDefs.map((def) => {
          const Icon = channelIcons[def.channel];
          const destinations = destinationsByChannel[def.channel] ?? [];
          const isConnected = destinations.length > 0;
          // A locked channel stays visible — the point is that it exists and
          // what it costs — but it cannot be connected on this plan.
          const isLocked = !isConnected && lockedChannels.includes(def.channel);

          return (
            <Card
              key={def.channel}
              className={cn(
                'flex h-full flex-col rounded-xl border bg-card p-4 transition-colors justify-between',
                isConnected
                  ? 'border-primary/50 dark:border-primary/40'
                  : 'border-dashed border-border hover:border-foreground/30'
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
                  <p className="text-sm font-semibold text-foreground">{def.label}</p>
                  <p className="mt-0.5 text-xs text-muted-foreground">{def.description}</p>
                </div>
              </div>

              {isLocked ? (
                <UpgradeLink
                  workspaceSlug={workspaceSlug}
                  className={cn(
                    buttonVariants({ variant: 'secondary', size: 'sm' }),
                    'mt-4 w-full'
                  )}
                >
                  <Sparkles className="size-3.5" />
                  Upgrade to Premium
                </UpgradeLink>
              ) : (
                <Button
                  variant={'secondary'}
                  size="sm"
                  className="mt-4 w-full"
                  onClick={() => handlePrimary(def, destinations)}
                >
                  {isConnected ? (
                    <>
                      <Settings2 className="size-3.5" />
                      Edit
                    </>
                  ) : (
                    <>
                      <PlusIcon className="size-3.5" />
                      Connect
                    </>
                  )}
                </Button>
              )}
            </Card>
          );
        })}
      </div>

      <ConnectChannelDialog
        open={Boolean(activeDef)}
        onOpenChange={closeFormDialog}
        channelDef={activeDef}
        notification={editing}
        onConnect={onConnect}
        onUpdate={onUpdate}
        onDelete={onDisconnect}
        onTest={onTest}
        isLoading={editing ? isUpdating : isConnecting}
        isDeleting={isDisconnecting}
        isTesting={isTesting}
      />

      <EmailDestinationsDialog
        open={emailOpen}
        onOpenChange={setEmailOpen}
        destinations={destinationsByChannel.email ?? []}
        onSave={onSaveEmails}
        isSaving={isSavingEmails}
      />
    </>
  );
};
