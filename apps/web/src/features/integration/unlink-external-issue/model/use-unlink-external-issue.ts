'use client';

import { useMutation, useQueryClient } from '@tanstack/react-query';
import { toast } from 'sonner';
import { integrationKeys } from '@/entities/integration';
import type { IncidentExternalIssue } from '@/entities/integration';
import { getErrorMessage, integrationApi } from '@/shared/api';

export const useUnlinkExternalIssue = () => {
  const queryClient = useQueryClient();

  const mutation = useMutation({
    mutationFn: (issue: IncidentExternalIssue) =>
      integrationApi.unlinkExternalIssue(issue.incidentId, issue.id),
    onSuccess: async (_result, issue) => {
      toast.success('Issue unlinked');
      await queryClient.invalidateQueries({
        queryKey: integrationKeys.externalIssues(issue.incidentId),
      });
    },
    onError: (error) => toast.error(getErrorMessage(error)),
  });

  return {
    unlink: (issue: IncidentExternalIssue) => mutation.mutate(issue),
    unlinkingId: mutation.isPending ? (mutation.variables?.id ?? null) : null,
  };
};
