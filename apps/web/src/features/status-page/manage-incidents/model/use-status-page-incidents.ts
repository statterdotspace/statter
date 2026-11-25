'use client';

import { zodResolver } from '@hookform/resolvers/zod';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useState } from 'react';
import { useForm } from 'react-hook-form';
import { toast } from 'sonner';
import {
  incidentUpdateSchema,
  statusPageIncidentSchema,
  statusPageKeys,
} from '@/entities/status-page';
import type {
  IncidentUpdateForm,
  StatusPageIncident,
  StatusPageIncidentsListQuery,
  StatusPageIncidentForm,
} from '@/entities/status-page';
import { getErrorMessage, statusPageApi } from '@/shared/api';

const createDefaults: StatusPageIncidentForm = {
  title: '',
  status: 'investigating',
  impact: 'minor',
  componentIds: [],
  body: '',
  notifySubscribers: true,
};

export interface StatusPageIncidentSource {
  incidentId: string;
  monitorName: string;
}

export const useStatusPageIncidents = (
  statusPageId: string,
  query: StatusPageIncidentsListQuery = {}
) => {
  const queryClient = useQueryClient();
  const [isCreateOpen, setIsCreateOpen] = useState(false);
  const [source, setSource] = useState<StatusPageIncidentSource | null>(null);
  const [activeIncident, setActiveIncident] = useState<StatusPageIncident | null>(null);

  const listQuery = useQuery({
    queryKey: [...statusPageKeys.incidents(statusPageId), query],
    queryFn: () => statusPageApi.listIncidents(statusPageId, query),
  });

  const createForm = useForm<StatusPageIncidentForm>({
    resolver: zodResolver(statusPageIncidentSchema) as never,
    defaultValues: createDefaults,
  });

  const updateForm = useForm<IncidentUpdateForm>({
    resolver: zodResolver(incidentUpdateSchema) as never,
    defaultValues: { status: 'identified', body: '', notifySubscribers: true },
  });

  const invalidate = () =>
    queryClient.invalidateQueries({ queryKey: statusPageKeys.incidents(statusPageId) });

  const createMutation = useMutation({
    mutationFn: (values: StatusPageIncidentForm) =>
      statusPageApi.createIncident(statusPageId, {
        title: values.title,
        status: values.status,
        impact: values.impact,
        componentIds: values.componentIds,
        body: values.body,
        notifySubscribers: values.notifySubscribers,
        sourceIncidentId: source?.incidentId,
      }),
    onSuccess: async () => {
      toast.success('Incident published');
      await invalidate();
    },
    onError: (error) => toast.error(getErrorMessage(error)),
  });

  const addUpdateMutation = useMutation({
    mutationFn: ({ incidentId, values }: { incidentId: string; values: IncidentUpdateForm }) =>
      statusPageApi.addIncidentUpdate(statusPageId, incidentId, values),
    onSuccess: async (incident) => {
      toast.success(incident.status === 'resolved' ? 'Incident resolved' : 'Update published');
      await invalidate();
    },
    onError: (error) => toast.error(getErrorMessage(error)),
  });

  const removeMutation = useMutation({
    mutationFn: (incidentId: string) => statusPageApi.removeIncident(statusPageId, incidentId),
    onSuccess: async () => {
      toast.success('Incident deleted');
      await invalidate();
    },
    onError: (error) => toast.error(getErrorMessage(error)),
  });

  const handleCreateOpenChange = (open: boolean) => {
    if (!open) {
      createForm.reset(createDefaults);
      setSource(null);
    }
    setIsCreateOpen(open);
  };

  const openCreateWithSource = (
    draft: StatusPageIncidentForm,
    nextSource: StatusPageIncidentSource
  ) => {
    createForm.reset(draft);
    setSource(nextSource);
    setIsCreateOpen(true);
  };

  const handleCreate = createForm.handleSubmit(async (values) => {
    try {
      await createMutation.mutateAsync(values);
      handleCreateOpenChange(false);
    } catch {
      // Surfaced by the mutation's error toast.
    }
  });

  const openUpdate = (incident: StatusPageIncident) => {
    setActiveIncident(incident);
    updateForm.reset({
      status: incident.status === 'investigating' ? 'identified' : incident.status,
      body: '',
      notifySubscribers: true,
    });
  };

  const handleAddUpdate = updateForm.handleSubmit(async (values) => {
    if (!activeIncident) return;

    try {
      await addUpdateMutation.mutateAsync({ incidentId: activeIncident.id, values });
      setActiveIncident(null);
    } catch {
      // Surfaced by the mutation's error toast.
    }
  });

  const incidents = listQuery.data?.data ?? [];

  return {
    incidents,
    meta: listQuery.data?.meta,
    isError: listQuery.isError,
    retry: listQuery.refetch,
    activeIncidents: incidents.filter((incident) => incident.status !== 'resolved'),
    resolvedIncidents: incidents.filter((incident) => incident.status === 'resolved'),
    isLoading: listQuery.isLoading,

    createForm,
    isCreateOpen,
    handleCreateOpenChange,
    openCreateWithSource,
    source,
    handleCreate,
    isCreating: createMutation.isPending,

    updateForm,
    activeIncident,
    openUpdate,
    closeUpdate: () => setActiveIncident(null),
    handleAddUpdate,
    isAddingUpdate: addUpdateMutation.isPending,

    removeIncident: removeMutation.mutate,
  };
};
