/**
 * Query keys for the public status page. Kept in one factory so an invalidation
 * cannot drift from the key a hook subscribed with.
 */
export const statusPageKeys = {
  all: ['status-pages'] as const,
  publicSnapshot: (slug: string) => [...statusPageKeys.all, 'public', slug] as const,
};
