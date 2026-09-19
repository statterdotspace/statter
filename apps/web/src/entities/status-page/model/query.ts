import type { StatusPagesListQuery, StatusPageSubscribersListQuery } from './types';

/**
 * Query keys for status pages. Keeping them in one factory means an invalidation
 * after a mutation cannot drift from the key a hook subscribed with.
 */
export const statusPageKeys = {
  all: ['status-pages'] as const,
  capabilities: () => [...statusPageKeys.all, 'capabilities'] as const,
  lists: () => [...statusPageKeys.all, 'list'] as const,
  list: (query: StatusPagesListQuery = {}) => [...statusPageKeys.lists(), query] as const,
  details: () => [...statusPageKeys.all, 'detail'] as const,
  detail: (statusPageId: string) => [...statusPageKeys.details(), statusPageId] as const,
  layout: (statusPageId: string) =>
    [...statusPageKeys.detail(statusPageId), 'layout'] as const,
  domain: (statusPageId: string) =>
    [...statusPageKeys.detail(statusPageId), 'domain'] as const,
  incidents: (statusPageId: string) =>
    [...statusPageKeys.detail(statusPageId), 'incidents'] as const,
  subscribers: (statusPageId: string, query: StatusPageSubscribersListQuery = {}) =>
    [...statusPageKeys.detail(statusPageId), 'subscribers', query] as const,
  publicSnapshot: (slug: string) => [...statusPageKeys.all, 'public', slug] as const,
};
