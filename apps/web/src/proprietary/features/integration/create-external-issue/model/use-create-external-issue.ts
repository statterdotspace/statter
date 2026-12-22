// SPDX-License-Identifier: LicenseRef-Statter-Proprietary
'use client';

import { useMutation, useQueryClient } from '@tanstack/react-query';
import { toast } from 'sonner';
import { integrationKeys, useAllIntegrationTargets } from '@/proprietary/entities/integration';
import type { IncidentExternalIssue } from '@/proprietary/entities/integration';
import { getErrorMessage } from '@/shared/api';
import { integrationApi } from '@/proprietary/shared/api/integration-api';

export const useCreateExternalIssue = (incidentId: string, linked: IncidentExternalIssue[]) => {
  const queryClient = useQueryClient();
  const targetsQuery = useAllIntegrationTargets();

  const linkedTargetIds = new Set(linked.map((issue) => issue.targetId));
  const availableTargets = (targetsQuery.data ?? []).filter(
    (target) => target.enabled && !linkedTargetIds.has(target.id)
  );

  const mutation = useMutation({
    mutationFn: (targetId: string) => integrationApi.createExternalIssue(incidentId, targetId),
    onSuccess: async () => {
      toast.success('Issue queued — it shows up here in a few seconds');
      await queryClient.invalidateQueries({ queryKey: integrationKeys.externalIssues(incidentId) });
    },
    onError: (error) => toast.error(getErrorMessage(error)),
  });

  return {
    availableTargets,
    create: (targetId: string) => mutation.mutate(targetId),
    isCreating: mutation.isPending,
  };
};
