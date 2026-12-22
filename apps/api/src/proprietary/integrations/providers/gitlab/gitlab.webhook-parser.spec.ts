// SPDX-License-Identifier: LicenseRef-Statter-Proprietary
import { InboundWebhookRequest } from '../issue-tracker-provider.interface';
import { GitlabWebhookParser } from './gitlab.webhook-parser';

const SECRET = 'hook-secret';

const requestFor = (body: object, headers: Record<string, string> = {}): InboundWebhookRequest => ({
  rawBody: Buffer.from(JSON.stringify(body)),
  body,
  query: {},
  headers: {
    'x-gitlab-event': 'Issue Hook',
    'x-gitlab-token': SECRET,
    'x-gitlab-event-uuid': 'uuid-1',
    ...headers,
  },
});

const hook = (action: string, extra: object = {}) => ({
  object_kind: 'issue',
  user: { id: 7, username: 'ada' },
  object_attributes: { id: 5001, action, updated_at: '2026-12-10 10:00:00 UTC' },
  ...extra,
});

describe('GitlabWebhookParser', () => {
  const parser = new GitlabWebhookParser();

  it('accepts the connection secret and nothing else', () => {
    expect(parser.verify(requestFor(hook('close')), SECRET)).toBe(true);
    expect(parser.verify(requestFor(hook('close'), { 'x-gitlab-token': 'wrong' }), SECRET)).toBe(
      false
    );
    expect(parser.verify(requestFor(hook('close'), { 'x-gitlab-token': '' }), SECRET)).toBe(false);

    const missing = requestFor(hook('close'));
    delete missing.headers['x-gitlab-token'];
    expect(parser.verify(missing, SECRET)).toBe(false);
  });

  it('reads the event uuid for replay protection', () => {
    expect(parser.getDeliveryId(requestFor(hook('close')))).toBe('uuid-1');
  });

  it('maps close and reopen to state changes', () => {
    expect(parser.parse(requestFor(hook('close')))).toMatchObject({
      variant: 'issue_state_changed',
      externalId: '5001',
      state: 'closed',
      actorId: '7',
      actorName: 'ada',
    });
    expect(parser.parse(requestFor(hook('reopen')))).toMatchObject({ state: 'open' });
  });

  it('reads when the issue changed', () => {
    const event = parser.parse(requestFor(hook('close')));

    expect(event && 'occurredAt' in event && event.occurredAt?.toISOString()).toBe(
      '2026-12-10T10:00:00.000Z'
    );
  });

  it('maps assignee changes and ignores other updates', () => {
    expect(
      parser.parse(
        requestFor(
          hook('update', { changes: { assignees: {} }, assignees: [{ username: 'grace' }] })
        )
      )
    ).toMatchObject({ variant: 'issue_assigned', assignee: 'grace' });
    expect(
      parser.parse(requestFor(hook('update', { changes: { assignees: {} }, assignees: [] })))
    ).toMatchObject({ variant: 'issue_assigned', assignee: null });
    expect(parser.parse(requestFor(hook('update', { changes: { title: {} } })))).toBeNull();
  });

  it('ignores other events and hooks', () => {
    expect(parser.parse(requestFor(hook('open')))).toBeNull();
    expect(parser.parse(requestFor(hook('close'), { 'x-gitlab-event': 'Push Hook' }))).toBeNull();
    expect(parser.parse(requestFor({ object_kind: 'note' }))).toBeNull();
  });
});
