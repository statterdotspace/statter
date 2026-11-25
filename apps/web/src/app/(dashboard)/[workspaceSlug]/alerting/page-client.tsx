'use client';

import { useQuery } from '@tanstack/react-query';
import { AlertingBoard } from '@/features/alerting';
import { escalationPolicyApi, notificationsApi, onCallScheduleApi } from '@/shared/api';
import { DOCS } from '@/shared/config';
import {
  DocLink,
  PageContainer,
  PageDescription,
  PageHeader,
  PageTitle,
} from '@/shared/ui/page-wrapper';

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
    <PageContainer className="overflow-hidden">
      <PageHeader>
        <PageTitle>Alerting</PageTitle>
      </PageHeader>

      <div className="shrink-0 border-b border-border px-6 py-2.5">
        <PageDescription className="mx-auto max-w-5xl">
          Decide who hears about an incident,{' '}
          <DocLink href={DOCS.ALERTING}>how far it climbs</DocLink> if nobody answers, and who is
          carrying the pager when it does.
        </PageDescription>
      </div>

      <AlertingBoard notifications={notifications} policies={policies} schedules={schedules} />
    </PageContainer>
  );
};

export { AlertingPageClient };
