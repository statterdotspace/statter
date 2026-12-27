// SPDX-License-Identifier: LicenseRef-Statter-Proprietary
'use client';

import { useState } from 'react';
import { formatDistanceToNowStrict } from 'date-fns';
import {
  buildExternalIssueUrl,
  getDeliveryState,
  integrationDeliveryStatusMeta,
  integrationDeliveryVariantLabel,
  useIntegrationDeliveries,
} from '@/proprietary/entities/integration';
import type {
  IntegrationConnection,
  IntegrationDelivery,
  IntegrationDeliveryFilter,
  IntegrationTarget,
} from '@/proprietary/entities/integration';
import { useRetryIntegrationDelivery } from '@/proprietary/features/integration';
import { useDateFormatter } from '@/shared/lib/date';
import type { StatusDotMeta } from '@/shared/ui/list-meta';

export interface DeliveryRow {
  delivery: IntegrationDelivery;
  event: string;
  status: StatusDotMeta;
  targetName: string | null;
  issueUrl: string | null;
  createdRelative: string;
  createdExact: string;
  /** "Next try in 4 minutes" while waiting in the queue. */
  nextAttempt: { relative: string; exact: string } | null;
  completedExact: string | null;
  /** Has an error, a retry schedule or a retry button worth opening. */
  hasDetails: boolean;
  canRetry: boolean;
}

const relative = (value: string) => formatDistanceToNowStrict(new Date(value), { addSuffix: true });

/**
 * The deliveries of one connection: its own page, status filter and open
 * row, plus sending a failed one again. A retry only goes out while the
 * connection is active, so it is offered only then.
 */
export const useConnectionDeliveries = (
  connection: IntegrationConnection,
  targets: IntegrationTarget[]
) => {
  const formatter = useDateFormatter();
  const [page, setPage] = useState(1);
  const [filter, setFilter] = useState<IntegrationDeliveryFilter>('all');
  const [expandedId, setExpandedId] = useState<string | null>(null);
  const query = useIntegrationDeliveries(connection.id, page, filter);
  const retry = useRetryIntegrationDelivery();

  const targetNames = new Map(targets.map((target) => [target.id, target.name]));
  const isActive = connection.status === 'active';

  const rows: DeliveryRow[] = (query.data?.data ?? []).map((delivery) => {
    const state = getDeliveryState(delivery);
    const isWaiting = state === 'retrying' || state === 'pending';
    return {
      delivery,
      event: integrationDeliveryVariantLabel[delivery.variant],
      status: integrationDeliveryStatusMeta[state],
      targetName: delivery.targetId ? (targetNames.get(delivery.targetId) ?? null) : null,
      issueUrl: buildExternalIssueUrl(
        connection.provider,
        connection.baseUrl,
        delivery.externalRef
      ),
      createdRelative: relative(delivery.createdAt),
      createdExact: formatter.dateTimeSeconds(delivery.createdAt),
      nextAttempt: isWaiting
        ? {
            relative: relative(delivery.nextAttemptAt),
            exact: formatter.dateTimeSeconds(delivery.nextAttemptAt),
          }
        : null,
      completedExact: delivery.completedAt ? formatter.dateTimeSeconds(delivery.completedAt) : null,
      hasDetails: Boolean(delivery.lastError) || state !== 'succeeded',
      canRetry: state === 'dead',
    };
  });

  return {
    rows,
    meta: query.data?.meta ?? null,
    isLoading: query.isLoading,
    isError: query.isError,
    refetch: () => void query.refetch(),
    page,
    setPage: (next: number) => {
      setPage(next);
      setExpandedId(null);
    },
    filter,
    setFilter: (next: IntegrationDeliveryFilter) => {
      setFilter(next);
      setPage(1);
      setExpandedId(null);
    },
    expandedId,
    toggle: (id: string) => setExpandedId((current) => (current === id ? null : id)),
    retry: retry.retry,
    retryingId: retry.retryingId,
    /** Why Retry is greyed out for a dead delivery, if it is. */
    retryBlockedReason: isActive
      ? null
      : 'Reconnect or reactivate this connection first — nothing is sent while it is not active.',
  };
};

export type ConnectionDeliveries = ReturnType<typeof useConnectionDeliveries>;
