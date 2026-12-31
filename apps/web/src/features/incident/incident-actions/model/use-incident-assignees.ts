'use client';

import { useQuery } from '@tanstack/react-query';
import { workspaceApi } from '@/shared/api';

/**
 * Members who can own an incident. Pending invitations have no account yet,
 * so they cannot be assigned.
 */
export const useIncidentAssignees = () => {
  const query = useQuery({
    queryKey: ['workspace-members', 'assignable'],
    queryFn: () => workspaceApi.listMembers({ perPage: 100 }),
  });

  const members = (query.data?.data ?? []).filter(
    (member): member is typeof member & { userId: string } => Boolean(member.userId)
  );

  return { members, isLoading: query.isLoading };
};
