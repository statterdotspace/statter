'use client';

import { useEffect } from 'react';
import { useSearchParams } from 'next/navigation';
import { toast } from 'sonner';
import { DOCS } from '@/shared/config';
import {
  DocLink,
  PageContainer,
  PageContent,
  PageDescription,
  PageHeader,
  PageTitle,
} from '@/shared/ui/page-wrapper';
import { NotificationsList, useNotifications } from '@/features/notifications';

const NotificationsPageClient = () => {
  const searchParams = useSearchParams();

  const {
    notifications,
    isLoading,
    lockedChannels,
    connect,
    update,
    openTelegramConnect,
    openSlackConnect,
    disconnect,
    saveEmails,
    sendTest,
    isTesting,
    isConnecting,
    isUpdating,
    isDisconnecting,
    isSavingEmails,
  } = useNotifications();

  useEffect(() => {
    const connected = searchParams.get('connected');
    const error = searchParams.get('error');

    if (connected === 'slack') {
      toast.success('Slack connected successfully!');
    }
    if (error === 'slack_oauth_failed') {
      toast.error('Failed to connect Slack. Please try again.');
    }
  }, [searchParams]);

  return (
    <PageContainer>
      <PageHeader>
        <PageTitle>Notifications</PageTitle>
      </PageHeader>
      <PageContent className="flex flex-col gap-3">
        <PageDescription className="text-xs text-muted-foreground">
          Where alerts can be delivered — email, Slack, Telegram or{' '}
          <DocLink href={DOCS.WEBHOOKS}>a webhook of your own</DocLink>. Which of them an incident
          actually reaches is decided by the routing rules under Alerting.
        </PageDescription>

        <NotificationsList
          notifications={notifications}
          isLoading={isLoading}
          lockedChannels={lockedChannels}
          onConnect={connect}
          onConnectTelegram={openTelegramConnect}
          onConnectSlack={openSlackConnect}
          onUpdate={update}
          onDisconnect={disconnect}
          onSaveEmails={saveEmails}
          onTest={sendTest}
          isTesting={isTesting}
          isConnecting={isConnecting}
          isUpdating={isUpdating}
          isDisconnecting={isDisconnecting}
          isSavingEmails={isSavingEmails}
        />
      </PageContent>
    </PageContainer>
  );
};

export { NotificationsPageClient };
