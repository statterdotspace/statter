'use client';

import { useQuery } from '@tanstack/react-query';
import { toUserBadge } from '@/entities/user';
import { workspaceApi } from '@/shared/api';

/**
 * Members who can take a shift. Pending invitations have no account yet, so
 * they are left out. The list only carries emails, which is all a rotation
 * shows about a person.
 */
export const useAssignableMembers = (enabled = true) => {
  const query = useQuery({
    queryKey: ['workspace-members', 'assignable'],
    queryFn: () => workspaceApi.listMembers({ perPage: 100 }),
    enabled,
  });

  const members = (query.data?.data ?? []).filter(
    (member): member is typeof member & { userId: string } => Boolean(member.userId)
  );

  const emailFor = (userId: string) =>
    members.find((member) => member.userId === userId)?.email ?? 'Former member';

  const badgeFor = (userId: string) => toUserBadge({ id: userId, email: emailFor(userId) });

  return { members, emailFor, badgeFor, isLoading: query.isLoading };
};
