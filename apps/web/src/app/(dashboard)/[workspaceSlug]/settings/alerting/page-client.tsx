'use client';

import { useQuery } from '@tanstack/react-query';
import { AlertingBoard, ConfirmationPolicyCard } from '@/features/alerting';
import { escalationPolicyApi, notificationsApi, onCallScheduleApi } from '@/shared/api';
import { PageContainer, PageContent } from '@/shared/ui/page-wrapper';

/**
 * Rules, ladders and rotations live on one page because they are read
 * together: a rule names a policy, and a policy tier names a rotation.
 */
const SettingsAlertingPageClient = () => {
  const notificationsQuery = useQuery({
    queryKey: ['notifications'],
    queryFn: () => notificationsApi.list(),
  });

  const policiesQuery = useQuery({
    queryKey: ['escalation-policies'],
    queryFn: () => escalationPolicyApi.list(),
  });

  const schedulesQuery = useQuery({
    queryKey: ['on-call-schedules'],
    queryFn: () => onCallScheduleApi.list(),
  });

  const notifications = notificationsQuery.data ?? [];
  const policies = policiesQuery.data ?? [];
  const schedules = schedulesQuery.data ?? [];

  return (
    <PageContainer>
      <PageContent className="flex flex-col gap-8">
        <div>
          <h3 className="font-semibold">Alerting</h3>
          <p className="mt-1 text-sm text-neutral-500">
            Decide who hears about an incident, how far it climbs if nobody answers, and who is
            carrying the pager when it does.
          </p>
        </div>
        <AlertingBoard notifications={notifications} policies={policies} schedules={schedules} />
        <ConfirmationPolicyCard />
      </PageContent>
    </PageContainer>
  );
};

export { SettingsAlertingPageClient };
