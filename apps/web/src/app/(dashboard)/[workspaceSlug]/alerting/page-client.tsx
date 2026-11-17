'use client';

import { useQuery } from '@tanstack/react-query';
import { AlertingBoard, ConfirmationPolicyCard } from '@/features/alerting';
import { escalationPolicyApi, notificationsApi, onCallScheduleApi } from '@/shared/api';
import { DOCS } from '@/shared/config';
import {
  DocLink,
  PageContainer,
  PageContent,
  PageDescription,
  PageHeader,
  PageTitle,
} from '@/shared/ui/page-wrapper';

/**
 * Rules, ladders and rotations live on one page because they are read
 * together: a rule names a policy, and a policy tier names a rotation.
 */
const AlertingPageClient = () => {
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
      <PageHeader>
        <PageTitle>Alerting</PageTitle>
      </PageHeader>
      <PageContent className="flex flex-col gap-8">
        <PageDescription>
          Decide who hears about an incident,{' '}
          <DocLink href={DOCS.ALERTING}>how far it climbs</DocLink> if nobody answers, and who is
          carrying the pager when it does.
        </PageDescription>
        <AlertingBoard notifications={notifications} policies={policies} schedules={schedules} />
        <ConfirmationPolicyCard />
      </PageContent>
    </PageContainer>
  );
};

export { AlertingPageClient };
