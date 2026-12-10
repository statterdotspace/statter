'use client';

import { useIncidentExternalIssues } from '@/entities/integration';
import { useUnlinkExternalIssue } from '@/features/integration';

export const useIncidentExternalIssuesCard = (incidentId: string) => {
  const issuesQuery = useIncidentExternalIssues(incidentId);
  const { unlink, unlinkingId } = useUnlinkExternalIssue();

  return {
    issues: issuesQuery.data ?? [],
    isLoading: issuesQuery.isLoading,
    unlink,
    unlinkingId,
  };
};
