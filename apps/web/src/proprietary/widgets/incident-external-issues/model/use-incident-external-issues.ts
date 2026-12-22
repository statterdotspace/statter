// SPDX-License-Identifier: LicenseRef-Statter-Proprietary
'use client';

import { useIncidentExternalIssues } from '@/proprietary/entities/integration';
import { useUnlinkExternalIssue } from '@/proprietary/features/integration';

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
