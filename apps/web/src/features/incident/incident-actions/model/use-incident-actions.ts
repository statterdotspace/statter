'use client';

import { useMutation, useQueryClient } from '@tanstack/react-query';
import { toast } from 'sonner';
import { getErrorMessage, incidentApi } from '@/shared/api';
import type { IncidentSeverity } from '@/entities/incident';

interface UseIncidentActionsParams {
  incidentId: string;
  monitorId: string;
}

/**
 * Everything a responder can do to an incident from where the alert landed.
 * Acknowledging is the important one: it stops the escalation chain, so the
 * incident and its timeline are both refetched right after.
 */
export const useIncidentActions = ({ incidentId, monitorId }: UseIncidentActionsParams) => {
  const queryClient = useQueryClient();

  const refresh = async () => {
    await Promise.all([
      queryClient.invalidateQueries({ queryKey: ['incident', monitorId, incidentId] }),
      queryClient.invalidateQueries({ queryKey: ['incident-timeline', incidentId] }),
      queryClient.invalidateQueries({ queryKey: ['incidents'] }),
    ]);
  };

  const acknowledgeMutation = useMutation({
    mutationFn: () => incidentApi.acknowledge(incidentId),
    onSuccess: async () => {
      toast.success('Acknowledged — escalation stopped');
      await refresh();
    },
    onError: (error) => toast.error(getErrorMessage(error)),
  });

  const assignMutation = useMutation({
    mutationFn: (assigneeId: string | null) => incidentApi.assign(incidentId, { assigneeId }),
    onSuccess: async (_data, assigneeId) => {
      toast.success(assigneeId ? 'Incident assigned' : 'Incident unassigned');
      await refresh();
    },
    onError: (error) => toast.error(getErrorMessage(error)),
  });

  const commentMutation = useMutation({
    mutationFn: (message: string) => incidentApi.comment(incidentId, { message }),
    onSuccess: async () => {
      await refresh();
    },
    onError: (error) => toast.error(getErrorMessage(error)),
  });

  const noteMutation = useMutation({
    mutationFn: (message: string) => incidentApi.note(incidentId, { message }),
    onSuccess: async () => {
      await refresh();
    },
    onError: (error) => toast.error(getErrorMessage(error)),
  });

  const severityMutation = useMutation({
    mutationFn: (severity: IncidentSeverity) =>
      incidentApi.changeSeverity(incidentId, { severity }),
    onSuccess: async () => {
      toast.success('Severity updated');
      await refresh();
    },
    onError: (error) => toast.error(getErrorMessage(error)),
  });

  const resolveMutation = useMutation({
    mutationFn: () => incidentApi.resolve(incidentId),
    onSuccess: async () => {
      toast.success('Incident resolved');
      await refresh();
    },
    onError: (error) => toast.error(getErrorMessage(error)),
  });

  return {
    acknowledge: () => acknowledgeMutation.mutate(),
    assign: (assigneeId: string | null) => assignMutation.mutate(assigneeId),
    comment: (message: string) => commentMutation.mutateAsync(message),
    note: (message: string) => noteMutation.mutateAsync(message),
    changeSeverity: (severity: IncidentSeverity) => severityMutation.mutate(severity),
    resolve: () => resolveMutation.mutate(),
    isAcknowledging: acknowledgeMutation.isPending,
    isAssigning: assignMutation.isPending,
    isCommenting: commentMutation.isPending,
    isChangingSeverity: severityMutation.isPending,
    isResolving: resolveMutation.isPending,
  };
};
