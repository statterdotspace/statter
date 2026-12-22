// SPDX-License-Identifier: LicenseRef-Statter-Proprietary
import {
  IncidentOrm,
  IntegrationDeliveryVariant,
  IntegrationTargetOrm,
  MonitorOrm,
} from '@statter/database';
import type { EnqueueDeliveryParams } from '../services/integration-delivery.service';
import {
  buildIncidentMarker,
  buildIncidentUrl,
  renderIssue,
  renderReopenedComment,
} from './render-issue';

const DEFAULT_FRONTEND_URL = 'http://localhost:3000';

export const buildIncidentLink = (
  frontendUrl: string | undefined,
  workspaceSlug: string,
  incident: Pick<IncidentOrm, 'id' | 'monitorId'>
): string =>
  buildIncidentUrl(
    frontendUrl || DEFAULT_FRONTEND_URL,
    workspaceSlug,
    incident.monitorId,
    incident.id
  );

export const createDedupeKey = (incidentId: string, targetId: string) =>
  `create:${incidentId}:${targetId}`;
export const commentDedupeKey = (incidentEventId: string, targetId: string) =>
  `comment:${incidentEventId}:${targetId}`;
export const resolveDedupeKey = (incidentId: string, targetId: string) =>
  `resolve:${incidentId}:${targetId}`;

type TargetForDelivery = Pick<
  IntegrationTargetOrm,
  'id' | 'workspaceId' | 'connectionId' | 'config'
>;

export const buildCreateIssueDelivery = (params: {
  incident: IncidentOrm;
  monitor: Pick<MonitorOrm, 'id' | 'name' | 'environment' | 'regions'>;
  target: TargetForDelivery;
  tags: string[];
  incidentUrl: string;
  origin: 'auto' | 'manual';
  createdById?: string | null;
}): EnqueueDeliveryParams => {
  const { incident, monitor, target } = params;
  const regions = incident.affectedRegions?.length
    ? incident.affectedRegions
    : (monitor.regions ?? []);
  const rendered = renderIssue({
    incident,
    monitorName: monitor.name,
    environment: monitor.environment,
    tags: params.tags,
    regions,
    incidentUrl: params.incidentUrl,
    includeErrorDetails: target.config.includeErrorDetails ?? false,
  });

  return {
    workspaceId: target.workspaceId,
    connectionId: target.connectionId,
    targetId: target.id,
    incidentId: incident.id,
    variant: IntegrationDeliveryVariant.CREATE_ISSUE,
    dedupeKey: createDedupeKey(incident.id, target.id),
    payload: {
      title: rendered.title,
      body: rendered.body,
      labels: target.config.labels ?? [],
      priority: target.config.severityMapping?.[incident.severity] ?? null,
      monitorId: monitor.id,
      marker: buildIncidentMarker(incident.id),
      origin: params.origin,
      createdById: params.createdById ?? null,
      reopenBody: renderReopenedComment({
        incident,
        monitorName: monitor.name,
        incidentUrl: params.incidentUrl,
      }),
    },
  };
};

export const buildCommentDelivery = (params: {
  incidentId: string;
  incidentEventId: string;
  target: TargetForDelivery;
  body: string;
}): EnqueueDeliveryParams => ({
  workspaceId: params.target.workspaceId,
  connectionId: params.target.connectionId,
  targetId: params.target.id,
  incidentId: params.incidentId,
  variant: IntegrationDeliveryVariant.ADD_COMMENT,
  dedupeKey: commentDedupeKey(params.incidentEventId, params.target.id),
  payload: { body: params.body },
});

export const buildResolveDelivery = (params: {
  incidentId: string;
  target: TargetForDelivery;
  body: string;
}): EnqueueDeliveryParams => ({
  workspaceId: params.target.workspaceId,
  connectionId: params.target.connectionId,
  targetId: params.target.id,
  incidentId: params.incidentId,
  variant: IntegrationDeliveryVariant.RESOLVE_ISSUE,
  dedupeKey: resolveDedupeKey(params.incidentId, params.target.id),
  payload: {
    body: params.body,
    close: params.target.config.onResolve === 'close',
  },
});
