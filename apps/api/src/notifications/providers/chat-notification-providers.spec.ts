import { HttpService } from '@nestjs/axios';
import { of } from 'rxjs';
import { CheckStatus, IncidentSeverity, IncidentTrigger } from '@statter/database';
import { NotificationPayload } from '../types/notification.types';
import { GoogleChatNotificationProvider } from './google-chat.notification-provider';
import { MattermostNotificationProvider } from './mattermost.notification-provider';
import { RocketChatNotificationProvider } from './rocketchat.notification-provider';
import { ZulipNotificationProvider } from './zulip.notification-provider';

/**
 * These four channels have no sandbox to try a payload against, so the shape
 * each platform documents is pinned down here: a field renamed or added by
 * accident is a message the platform silently refuses in production.
 */
const payload = (overrides: Partial<NotificationPayload> = {}): NotificationPayload => ({
  variant: 'opened',
  incidentId: 'inc-1',
  severity: IncidentSeverity.SEV1,
  trigger: IncidentTrigger.AVAILABILITY,
  summary: 'Checkout API is down.',
  monitorId: 'mon-1',
  monitorName: 'Checkout API',
  monitorUrl: 'https://checkout.example.com',
  environment: 'production',
  tags: ['checkout'],
  workspaceId: 'ws-1',
  region: 'Stockholm',
  status: CheckStatus.DOWN,
  statusCode: 503,
  latencyMs: 1200,
  errorMessage: null,
  checkedAt: new Date('2026-01-01T00:00:00Z'),
  ...overrides,
});

const httpServiceSpy = () => {
  const post = jest.fn().mockReturnValue(of({ data: {} }));
  return { post } as unknown as HttpService & { post: jest.Mock };
};

describe('Google Chat provider', () => {
  it('posts a cardsV2 card with the headline as the message text', async () => {
    const http = httpServiceSpy();
    await new GoogleChatNotificationProvider(http).send(payload(), {
      webhookUrl: 'https://chat.googleapis.com/v1/spaces/AAA/messages?key=k&token=t',
    });

    const [url, body, config] = http.post.mock.calls[0];
    expect(url).toBe('https://chat.googleapis.com/v1/spaces/AAA/messages?key=k&token=t');
    expect(config.headers['Content-Type']).toBe('application/json; charset=UTF-8');
    expect(body.text).toContain('Checkout API');

    const card = body.cardsV2[0].card;
    expect(card.header).toEqual({ title: 'Checkout API', subtitle: 'SEV-1 · production' });
    // Card text is a small HTML subset, not markdown.
    expect(card.sections[0].widgets[0].textParagraph.text).toBe('<b>Checkout API is down.</b>');

    const url_ = card.sections[1].widgets.find(
      (widget: { decoratedText: { topLabel: string } }) => widget.decoratedText.topLabel === 'URL'
    );
    expect(url_.decoratedText).toMatchObject({
      text: '<a href="https://checkout.example.com">https://checkout.example.com</a>',
      wrapText: true,
    });
  });

  it('escapes HTML coming from the monitor', async () => {
    const http = httpServiceSpy();
    await new GoogleChatNotificationProvider(http).send(
      payload({ summary: 'Broke <script>alert(1)</script>' }),
      { webhookUrl: 'https://chat.googleapis.com/v1/spaces/AAA/messages' }
    );

    const body = http.post.mock.calls[0][1];
    expect(body.cardsV2[0].card.sections[0].widgets[0].textParagraph.text).toBe(
      '<b>Broke &lt;script&gt;alert(1)&lt;/script&gt;</b>'
    );
  });

  it('refuses to send without a webhook URL', async () => {
    await expect(
      new GoogleChatNotificationProvider(httpServiceSpy()).send(payload(), {})
    ).rejects.toThrow('Google Chat webhook URL is not configured');
  });
});

describe('Mattermost provider', () => {
  it('posts text plus a top-level legacy attachment', async () => {
    const http = httpServiceSpy();
    await new MattermostNotificationProvider(http).send(payload(), {
      webhookUrl: 'https://chat.example.com/hooks/abc',
      channel: 'incidents',
    });

    const [url, body] = http.post.mock.calls[0];
    expect(url).toBe('https://chat.example.com/hooks/abc');
    expect(body.channel).toBe('incidents');

    const [attachment] = body.attachments;
    // `fallback` is the one required attachment field.
    expect(attachment.fallback).toBe(body.text);
    expect(attachment.color).toBe('#DC2626');
    expect(attachment.title_link).toBe('https://checkout.example.com');
    expect(attachment.fields).toContainEqual({ title: 'Severity', value: 'SEV-1', short: true });
    // Mattermost does not render a footer timestamp field.
    expect(attachment).not.toHaveProperty('ts');
  });

  it('turns green and carries the duration once the incident is resolved', async () => {
    const http = httpServiceSpy();
    await new MattermostNotificationProvider(http).send(
      payload({ variant: 'resolved', durationSeconds: 432 }),
      { webhookUrl: 'https://chat.example.com/hooks/abc' }
    );

    const [attachment] = http.post.mock.calls[0][1].attachments;
    expect(attachment.color).toBe('#16A34A');
    expect(attachment.fields).toContainEqual({ title: 'Duration', value: '7m 12s', short: true });
  });

  it('omits title_link when the monitor has no http target', async () => {
    const http = httpServiceSpy();
    await new MattermostNotificationProvider(http).send(payload({ monitorUrl: 'db.internal' }), {
      webhookUrl: 'https://chat.example.com/hooks/abc',
    });

    const [, body] = http.post.mock.calls[0] as [string, { attachments: object[] }];
    expect(body.attachments[0]).not.toHaveProperty('title_link');
  });
});

describe('Rocket.Chat provider', () => {
  it('sends only keys the post-message schema allows', async () => {
    const http = httpServiceSpy();
    await new RocketChatNotificationProvider(http).send(payload(), {
      webhookUrl: 'https://chat.example.com/hooks/id/token',
      channel: '#alerts',
    });

    const [url, body] = http.post.mock.calls[0] as [
      string,
      { attachments: Record<string, unknown>[] },
    ];
    expect(url).toBe('https://chat.example.com/hooks/id/token');
    expect(Object.keys(body).sort()).toEqual(['attachments', 'channel', 'text']);

    const [attachment] = body.attachments;
    // Anything outside the schema is rejected with error-invalid-params.
    expect(attachment).not.toHaveProperty('fallback');
    expect(attachment).not.toHaveProperty('footer');
    expect(attachment.ts).toBe('2026-01-01T00:00:00.000Z');
    expect(attachment.color).toBe('#DC2626');
  });

  it('leaves the channel out when the integration default is kept', async () => {
    const http = httpServiceSpy();
    await new RocketChatNotificationProvider(http).send(payload(), {
      webhookUrl: 'https://chat.example.com/hooks/id/token',
    });

    expect(http.post.mock.calls[0][1]).not.toHaveProperty('channel');
  });
});

describe('Zulip provider', () => {
  it('posts form-encoded parameters with the bot as HTTP Basic credentials', async () => {
    const http = httpServiceSpy();
    await new ZulipNotificationProvider(http).send(payload(), {
      realmUrl: 'https://example.zulipchat.com/',
      botEmail: 'bot@example.zulipchat.com',
      apiKey: 'secret',
      channel: 'monitoring',
    });

    const [url, body, config] = http.post.mock.calls[0] as [
      string,
      string,
      { headers: Record<string, string>; auth: { username: string; password: string } },
    ];
    // The trailing slash must not survive into the path.
    expect(url).toBe('https://example.zulipchat.com/api/v1/messages');
    expect(config.headers['content-type']).toBe('application/x-www-form-urlencoded');
    expect(config.auth).toEqual({ username: 'bot@example.zulipchat.com', password: 'secret' });

    const params = new URLSearchParams(body);
    expect(params.get('type')).toBe('stream');
    // `to` is a JSON-encoded channel name.
    expect(params.get('to')).toBe('"monitoring"');
    expect(params.get('topic')).toBe('Statter alerts');
    expect(params.get('content')).toContain('* **Severity:** SEV-1');
  });

  it('refuses to send without bot credentials', async () => {
    await expect(
      new ZulipNotificationProvider(httpServiceSpy()).send(payload(), {
        realmUrl: 'https://example.zulipchat.com',
        channel: 'monitoring',
      })
    ).rejects.toThrow('Zulip bot credentials are not configured');
  });
});
