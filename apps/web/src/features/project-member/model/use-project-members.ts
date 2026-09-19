'use client';

import { useMemo } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { toast } from 'sonner';
import type {
  CreateProjectMemberPayload,
  Monitor,
  ProjectMember,
  UpdateProjectMemberPayload,
  WorkspaceMemberRow,
} from '@/entities';
import { getErrorMessage, monitorApi, projectMemberApi, workspaceApi } from '@/shared/api';

const useProjectMembers = (projectId: string) => {
  const queryClient = useQueryClient();
  const membersKey = ['project-members', projectId];

  const membersQuery = useQuery({
    queryKey: membersKey,
    queryFn: () => projectMemberApi.list(projectId),
  });

  const monitorsQuery = useQuery({
    queryKey: ['monitors', 'project-scope-picker', projectId],
    queryFn: () => monitorApi.list({ projectId, page: 1, perPage: 100 }),
  });

  const workspaceMembersQuery = useQuery({
    queryKey: ['workspace-members', 'for-project-member-picker'],
    queryFn: () => workspaceApi.listMembers({ page: 1, perPage: 100 }),
  });

  const invalidate = () => queryClient.invalidateQueries({ queryKey: membersKey });

  const createMutation = useMutation({
    mutationFn: (payload: CreateProjectMemberPayload) => projectMemberApi.create(projectId, payload),
    onSuccess: async () => {
      toast.success('Member added to project');
      await invalidate();
    },
    onError: (error) => toast.error(getErrorMessage(error)),
  });

  const updateMutation = useMutation({
    mutationFn: ({ memberId, payload }: { memberId: string; payload: UpdateProjectMemberPayload }) =>
      projectMemberApi.update(projectId, memberId, payload),
    onSuccess: async () => {
      toast.success('Member access updated');
      await invalidate();
    },
    onError: (error) => toast.error(getErrorMessage(error)),
  });

  const removeMutation = useMutation({
    mutationFn: (memberId: string) => projectMemberApi.remove(projectId, memberId),
    onSuccess: async () => {
      toast.success('Member removed from project');
      await invalidate();
    },
    onError: (error) => toast.error(getErrorMessage(error)),
  });

  const members: ProjectMember[] = membersQuery.data ?? [];
  const monitors: Monitor[] = monitorsQuery.data?.data ?? [];
  const workspaceMembers: WorkspaceMemberRow[] = workspaceMembersQuery.data?.data ?? [];

  return useMemo(
    () => ({
      members,
      monitors,
      workspaceMembers,
      isLoading: membersQuery.isLoading,
      addMember: (payload: CreateProjectMemberPayload) => createMutation.mutateAsync(payload),
      updateMember: (memberId: string, payload: UpdateProjectMemberPayload) =>
        updateMutation.mutateAsync({ memberId, payload }),
      removeMember: (memberId: string) => removeMutation.mutateAsync(memberId),
      isAdding: createMutation.isPending,
      isUpdating: updateMutation.isPending,
      isRemoving: removeMutation.isPending,
    }),
    [members, monitors, workspaceMembers, membersQuery.isLoading, createMutation, updateMutation, removeMutation]
  );
};

export { useProjectMembers };
