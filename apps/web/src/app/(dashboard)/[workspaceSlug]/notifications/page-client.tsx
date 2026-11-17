'use client';

import { useEffect } from 'react';
import { useSearchParams } from 'next/navigation';
import { toast } from 'sonner';
import { PageContainer, PageContent, PageHeader, PageTitle } from '@/shared/ui/page-wrapper';
import { NotificationsList, useNotifications } from '@/features/notifications';

const NotificationsPageClient = () => {
  const searchParams = useSearchParams();

  const {
    notifications,
    isLoading,
    connect,
    openTelegramConnect,
    openSlackConnect,
    disconnect,
    test,
    isConnecting,
    isDisconnecting,
    testingId,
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
      <PageContent>
        <p className="mb-6 text-sm text-neutral-500">
          Where alerts can be delivered. Which of them an incident actually reaches is decided by
          the routing rules under Alerting.
        </p>

        <NotificationsList
          notifications={notifications}
          isLoading={isLoading}
          onConnect={connect}
          onConnectTelegram={openTelegramConnect}
          onConnectSlack={openSlackConnect}
          onDisconnect={disconnect}
          onTest={test}
          isConnecting={isConnecting}
          isDisconnecting={isDisconnecting}
          testingId={testingId}
        />
      </PageContent>
    </PageContainer>
  );
};

export { NotificationsPageClient };
