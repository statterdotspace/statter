/** The public slice of a user that list endpoints join (creator, owner, actor). */
export interface UserProfileSummary {
  id: string;
  email: string;
  firstName?: string;
  lastName?: string | null;
  avatarUrl?: string | null;
}

/** "Jane Doe", falling back to the email when the profile has no name. */
export const getUserDisplayName = (user: UserProfileSummary): string =>
  [user.firstName, user.lastName].filter(Boolean).join(' ').trim() || user.email;

export const getUserInitials = (user: UserProfileSummary): string => {
  const parts = getUserDisplayName(user)
    .split(/[\s@._-]+/)
    .filter(Boolean);
  return ((parts[0]?.[0] ?? '') + (parts[1]?.[0] ?? '')).toUpperCase() || '?';
};

/** What an avatar + name chip renders; null when there is nobody to show. */
export const toUserBadge = (user: UserProfileSummary | null | undefined) =>
  user
    ? {
        name: getUserDisplayName(user),
        initials: getUserInitials(user),
        email: user.email,
        avatarUrl: user.avatarUrl ?? null,
      }
    : null;
