// SPDX-License-Identifier: LicenseRef-Statter-Proprietary
import { Injectable } from '@nestjs/common';
import { firstHeader, hmacSha256Hex, safeEqual } from '../../lib/timing-safe-equal';
import {
  IInboundWebhookParser,
  InboundIssueEvent,
  InboundWebhookRequest,
} from '../issue-tracker-provider.interface';

const SIGNATURE_PREFIX = 'sha256=';

const INSTALLATION_ACTIONS: Record<string, 'deleted' | 'suspended' | 'unsuspended'> = {
  deleted: 'deleted',
  suspend: 'suspended',
  unsuspend: 'unsuspended',
};

interface GithubIssuesEvent {
  action?: string;
  issue?: { id?: number; assignee?: { login?: string } | null; updated_at?: string };
  sender?: { id?: number; login?: string };
  installation?: { id?: number };
}

@Injectable()
export class GithubWebhookParser implements IInboundWebhookParser {
  verify(request: InboundWebhookRequest, secret: string): boolean {
    const signature = firstHeader(request.headers['x-hub-signature-256']);
    if (!signature || !signature.startsWith(SIGNATURE_PREFIX)) return false;

    const expected = `${SIGNATURE_PREFIX}${hmacSha256Hex(secret, request.rawBody)}`;
    return safeEqual(signature, expected);
  }

  getDeliveryId(request: InboundWebhookRequest): string | null {
    return firstHeader(request.headers['x-github-delivery']);
  }

  parse(request: InboundWebhookRequest): InboundIssueEvent | null {
    const eventName = firstHeader(request.headers['x-github-event']);
    const event = (request.body ?? {}) as GithubIssuesEvent;

    if (eventName === 'installation') {
      const action = INSTALLATION_ACTIONS[event.action ?? ''];
      if (!action || typeof event.installation?.id !== 'number') return null;
      return {
        variant: 'installation_changed',
        action,
        installationId: String(event.installation.id),
        actorId: null,
        actorName: null,
      };
    }

    if (eventName !== 'issues') return null;

    const issueId = event.issue?.id;
    if (typeof issueId !== 'number') return null;

    const externalId = String(issueId);
    const actorId = typeof event.sender?.id === 'number' ? String(event.sender.id) : null;
    const actorName = event.sender?.login ?? null;
    const updatedAt = event.issue?.updated_at ? Date.parse(event.issue.updated_at) : NaN;
    const occurredAt = Number.isNaN(updatedAt) ? null : new Date(updatedAt);

    switch (event.action) {
      case 'closed':
        return {
          variant: 'issue_state_changed',
          externalId,
          state: 'closed',
          actorId,
          actorName,
          occurredAt,
        };
      case 'reopened':
        return {
          variant: 'issue_state_changed',
          externalId,
          state: 'open',
          actorId,
          actorName,
          occurredAt,
        };
      case 'assigned':
      case 'unassigned':
        return {
          variant: 'issue_assigned',
          externalId,
          assignee: event.issue?.assignee?.login ?? null,
          actorId,
          actorName,
          occurredAt,
        };
      default:
        return null;
    }
  }
}
