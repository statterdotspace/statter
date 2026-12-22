// SPDX-License-Identifier: LicenseRef-Statter-Proprietary
import { Injectable } from '@nestjs/common';
import { firstHeader, safeEqual } from '../../lib/timing-safe-equal';
import {
  IInboundWebhookParser,
  InboundIssueEvent,
  InboundWebhookRequest,
} from '../issue-tracker-provider.interface';

interface GitlabIssueHook {
  object_kind?: string;
  user?: { id?: number; username?: string };
  object_attributes?: { id?: number; action?: string; updated_at?: string };
  assignees?: { username?: string }[];
  changes?: { assignees?: unknown };
}

const parseGitlabTime = (value: string | undefined): Date | null => {
  if (!value) return null;
  const parsed = Date.parse(value);
  return Number.isNaN(parsed) ? null : new Date(parsed);
};

@Injectable()
export class GitlabWebhookParser implements IInboundWebhookParser {
  verify(request: InboundWebhookRequest, secret: string): boolean {
    const token = firstHeader(request.headers['x-gitlab-token']);
    return Boolean(token) && safeEqual(token as string, secret);
  }

  getDeliveryId(request: InboundWebhookRequest): string | null {
    return firstHeader(request.headers['x-gitlab-event-uuid']);
  }

  parse(request: InboundWebhookRequest): InboundIssueEvent | null {
    if (firstHeader(request.headers['x-gitlab-event']) !== 'Issue Hook') return null;

    const hook = (request.body ?? {}) as GitlabIssueHook;
    const attributes = hook.object_attributes;
    if (hook.object_kind !== 'issue' || typeof attributes?.id !== 'number') return null;

    const externalId = String(attributes.id);
    const actorId = typeof hook.user?.id === 'number' ? String(hook.user.id) : null;
    const actorName = hook.user?.username ?? null;
    const occurredAt = parseGitlabTime(attributes.updated_at);

    switch (attributes.action) {
      case 'close':
        return {
          variant: 'issue_state_changed',
          externalId,
          state: 'closed',
          actorId,
          actorName,
          occurredAt,
        };
      case 'reopen':
        return {
          variant: 'issue_state_changed',
          externalId,
          state: 'open',
          actorId,
          actorName,
          occurredAt,
        };
      case 'update':
        if (!hook.changes || !('assignees' in hook.changes)) return null;
        return {
          variant: 'issue_assigned',
          externalId,
          assignee: hook.assignees?.[0]?.username ?? null,
          actorId,
          actorName,
          occurredAt,
        };
      default:
        return null;
    }
  }
}
