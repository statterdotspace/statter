// SPDX-License-Identifier: LicenseRef-Statter-Proprietary
import { createHmac } from 'crypto';
import { GithubWebhookParser } from './github.webhook-parser';
import { InboundWebhookRequest } from '../issue-tracker-provider.interface';

const SECRET = 'webhook-secret';

const requestFor = (
  body: object,
  headers: Record<string, string> = {},
  secret: string = SECRET
): InboundWebhookRequest => {
  const rawBody = Buffer.from(JSON.stringify(body));
  return {
    rawBody,
    body,
    query: {},
    headers: {
      'x-github-event': 'issues',
      'x-github-delivery': 'delivery-1',
      'x-hub-signature-256': `sha256=${createHmac('sha256', secret).update(rawBody).digest('hex')}`,
      ...headers,
    },
  };
};

describe('GithubWebhookParser', () => {
  const parser = new GithubWebhookParser();
  const closed = { action: 'closed', issue: { id: 42 }, sender: { id: 7, login: 'octocat' } };

  it('accepts a body signed with the connection secret', () => {
    expect(parser.verify(requestFor(closed), SECRET)).toBe(true);
  });

  it('rejects another secret, a missing or malformed signature, and a changed body', () => {
    expect(parser.verify(requestFor(closed, {}, 'other'), SECRET)).toBe(false);
    expect(parser.verify(requestFor(closed, { 'x-hub-signature-256': '' }), SECRET)).toBe(false);
    expect(parser.verify(requestFor(closed, { 'x-hub-signature-256': 'sha1=abc' }), SECRET)).toBe(
      false
    );

    const tampered = requestFor(closed);
    tampered.rawBody = Buffer.from(JSON.stringify({ ...closed, action: 'reopened' }));
    expect(parser.verify(tampered, SECRET)).toBe(false);
  });

  it('reads the delivery id for replay protection', () => {
    expect(parser.getDeliveryId(requestFor(closed))).toBe('delivery-1');
  });

  it('parses state changes and assignment', () => {
    expect(parser.parse(requestFor(closed))).toEqual({
      variant: 'issue_state_changed',
      externalId: '42',
      state: 'closed',
      actorId: '7',
      actorName: 'octocat',
      occurredAt: null,
    });
    expect(parser.parse(requestFor({ ...closed, action: 'reopened' }))).toMatchObject({
      state: 'open',
    });
    expect(
      parser.parse(
        requestFor({ action: 'assigned', issue: { id: 42, assignee: { login: 'hubot' } } })
      )
    ).toMatchObject({ variant: 'issue_assigned', assignee: 'hubot' });
  });

  it('reads when the tracker changed the issue', () => {
    const event = parser.parse(
      requestFor({ ...closed, issue: { id: 42, updated_at: '2026-12-01T10:00:00Z' } })
    );

    expect(event && 'occurredAt' in event && event.occurredAt?.toISOString()).toBe(
      '2026-12-01T10:00:00.000Z'
    );
  });

  it.each([
    ['deleted', 'deleted'],
    ['suspend', 'suspended'],
    ['unsuspend', 'unsuspended'],
  ])('parses installation %s', (action, expected) => {
    expect(
      parser.parse(
        requestFor({ action, installation: { id: 777 } }, { 'x-github-event': 'installation' })
      )
    ).toEqual({
      variant: 'installation_changed',
      action: expected,
      installationId: '777',
      actorId: null,
      actorName: null,
    });
  });

  it('ignores other installation actions', () => {
    expect(
      parser.parse(
        requestFor(
          { action: 'created', installation: { id: 777 } },
          { 'x-github-event': 'installation' }
        )
      )
    ).toBeNull();
  });

  it('ignores events it does not act on', () => {
    expect(parser.parse(requestFor({ zen: 'hi' }, { 'x-github-event': 'ping' }))).toBeNull();
    expect(parser.parse(requestFor({ ...closed, action: 'labeled' }))).toBeNull();
    expect(parser.parse(requestFor({ action: 'closed' }))).toBeNull();
  });
});
