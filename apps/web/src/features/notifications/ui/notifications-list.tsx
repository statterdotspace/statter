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
import { Skeleton } from '@statter/ui/components/skeleton';
import { StatusDot } from '@/shared/ui/list-meta';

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
 * Each channel is one row of the list; a green dot marks it once at least one
 * destination of that channel is connected. The row itself stays compact —
 * all destinations, their settings and removal live inside the dialog the
 * Connect / Edit button opens.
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
      <div className="divide-y divide-border overflow-hidden rounded-lg border border-border bg-background">
        {Array.from({ length: 8 }).map((_, index) => (
          <div key={index} className="flex h-14 items-center gap-3 px-3">
            <Skeleton className="size-7 rounded-md" />
            <div className="flex flex-1 flex-col gap-1.5">
              <Skeleton className="h-3.5 w-32" />
              <Skeleton className="h-3 w-72 max-w-full" />
            </div>
            <Skeleton className="h-7 w-24" />
          </div>
        ))}
      </div>
    );
  }

  return (
    <>
      <ul className="divide-y divide-border overflow-hidden rounded-lg border border-border bg-background">
        {notificationChannelDefs.map((def) => {
          const Icon = channelIcons[def.channel];
          const destinations = destinationsByChannel[def.channel] ?? [];
          const isConnected = destinations.length > 0;
          // A locked channel stays visible — the point is that it exists and
          // what it costs — but it cannot be connected on this plan.
          const isLocked = !isConnected && lockedChannels.includes(def.channel);

          return (
            <li
              key={def.channel}
              className="flex min-h-14 items-center gap-3 px-3 py-2 transition-colors hover:bg-muted/40"
            >
              <span
                className={cn(
                  'flex size-7 shrink-0 items-center justify-center rounded-md border border-border',
                  isConnected ? 'text-foreground' : 'text-muted-foreground'
                )}
                aria-hidden="true"
              >
                {Icon ? <Icon className="size-4" /> : null}
              </span>
              <div className="min-w-0 flex-1">
                <div className="flex min-w-0 items-center gap-2.5">
                  <p className="truncate text-sm font-medium text-foreground">{def.label}</p>
                  {isConnected ? (
                    <StatusDot
                      meta={{
                        label:
                          destinations.length > 1
                            ? `${destinations.length} connected`
                            : 'Connected',
                        dotClass: 'bg-emerald-500',
                        textClass: 'text-emerald-700 dark:text-emerald-400',
                      }}
                    />
                  ) : null}
                </div>
                <p className="truncate text-xs text-muted-foreground" title={def.description}>
                  {def.description}
                </p>
              </div>

              {isLocked ? (
                <UpgradeLink
                  workspaceSlug={workspaceSlug}
                  className={cn(buttonVariants({ variant: 'secondary', size: 'sm' }), 'shrink-0')}
                >
                  <Sparkles className="size-3.5" />
                  Upgrade to Premium
                </UpgradeLink>
              ) : (
                <Button
                  variant={'secondary'}
                  size="sm"
                  className="shrink-0"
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
            </li>
          );
        })}
      </ul>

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
