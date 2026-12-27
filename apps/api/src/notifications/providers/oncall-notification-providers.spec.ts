import { HttpService } from '@nestjs/axios';
import { of } from 'rxjs';
import { CheckStatus, IncidentSeverity, IncidentTrigger } from '@statter/database';
import { NotificationPayload } from '../types/notification.types';
import { RootlyNotificationProvider } from './rootly.notification-provider';
import { SplunkOnCallNotificationProvider } from './splunk-oncall.notification-provider';
import { SquadcastNotificationProvider } from './squadcast.notification-provider';

/**
 * What matters for these three is the alias contract: the key that opens the
 * alert has to be the key that closes it, or a recovered monitor leaves
 * somebody paged. These tests pin the key and the open/close vocabulary.
 */
const payload = (overrides: Partial<NotificationPayload> = {}): NotificationPayload => ({
  variant: 'opened',
  incidentId: 'inc-42',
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

describe('Splunk On-Call provider', () => {
  const restUrl = 'https://alert.victorops.com/integrations/generic/20131114/alert/KEY/routing';

  it('opens with CRITICAL and keys the incident by entity_id', async () => {
    const http = httpServiceSpy();
    await new SplunkOnCallNotificationProvider(http).send(payload(), { restUrl });

    const [url, body] = http.post.mock.calls[0] as [string, Record<string, unknown>];
    expect(url).toBe(restUrl);
    expect(body.message_type).toBe('CRITICAL');
    expect(body.entity_id).toBe('inc-42');
    expect(body.entity_display_name).toBe('Checkout API — SEV-1');
    expect(body.monitoring_tool).toBe('Statter');
    expect(body['vo_annotate.u.Monitor']).toBe('https://checkout.example.com');
  });

  it('recovers the same entity_id, without annotations', async () => {
    const http = httpServiceSpy();
    await new SplunkOnCallNotificationProvider(http).send(payload({ variant: 'resolved' }), {
      restUrl,
    });

    const [, body] = http.post.mock.calls[0] as [string, Record<string, unknown>];
    expect(body.message_type).toBe('RECOVERY');
    expect(body.entity_id).toBe('inc-42');
    expect(body).not.toHaveProperty('vo_annotate.u.Monitor');
  });

  it('downgrades a SEV-3 to WARNING and acks an acknowledgement', async () => {
    const http = httpServiceSpy();
    const provider = new SplunkOnCallNotificationProvider(http);

    await provider.send(payload({ severity: IncidentSeverity.SEV3 }), { restUrl });
    await provider.send(payload({ variant: 'acknowledged' }), { restUrl });
    // A test should prove the endpoint works without paging anyone.
    await provider.send(payload({ variant: 'test' }), { restUrl });

    const types = http.post.mock.calls.map(
      (call) => (call[1] as Record<string, unknown>).message_type
    );
    expect(types).toEqual(['WARNING', 'ACKNOWLEDGEMENT', 'INFO']);
  });

  it('refuses to send without a REST endpoint URL', async () => {
    await expect(
      new SplunkOnCallNotificationProvider(httpServiceSpy()).send(payload(), {})
    ).rejects.toThrow('Splunk On-Call REST endpoint URL is not configured');
  });
});

describe('Squadcast provider', () => {
  const webhookUrl = 'https://api.squadcast.com/v2/incidents/api/key';

  it('triggers with the incident id as event_id and colour-coded tags', async () => {
    const http = httpServiceSpy();
    await new SquadcastNotificationProvider(http).send(payload(), { webhookUrl });

    const [url, body] = http.post.mock.calls[0] as [
      string,
      { status: string; event_id: string; message: string; tags: Record<string, unknown> },
    ];
    expect(url).toBe(webhookUrl);
    expect(body.status).toBe('trigger');
    expect(body.event_id).toBe('inc-42');
    expect(body.message).toContain('Checkout API');
    expect(body.tags.severity).toEqual({ value: 'SEV-1', color: '#DC2626' });
    expect(body.tags.environment).toBe('production');
  });

  it('resolves with nothing but the status and the same event_id', async () => {
    const http = httpServiceSpy();
    await new SquadcastNotificationProvider(http).send(payload({ variant: 'resolved' }), {
      webhookUrl,
    });

    expect(http.post.mock.calls[0][1]).toEqual({ status: 'resolve', event_id: 'inc-42' });
  });
});

describe('Rootly provider', () => {
  const webhookUrl = 'https://webhooks.rootly.com/webhooks/incoming/generic_webhooks';

  it('fires with external_id and a bearer secret when one is configured', async () => {
    const http = httpServiceSpy();
    await new RootlyNotificationProvider(http).send(payload(), {
      webhookUrl,
      authToken: 'rootly-secret',
    });

    const [url, body, config] = http.post.mock.calls[0] as [
      string,
      Record<string, unknown>,
      { headers: Record<string, string> },
    ];
    expect(url).toBe(webhookUrl);
    expect(config.headers['authorization']).toBe('Bearer rootly-secret');
    expect(body.external_id).toBe('inc-42');
    expect(body.state).toBe('triggered');
    expect(body.source).toBe('Statter');
  });

  it('resolves the same external_id and sends no auth header without a token', async () => {
    const http = httpServiceSpy();
    await new RootlyNotificationProvider(http).send(payload({ variant: 'resolved' }), {
      webhookUrl,
    });

    const [, body, config] = http.post.mock.calls[0] as [
      string,
      Record<string, unknown>,
      { headers: Record<string, string> },
    ];
    expect(body.state).toBe('resolved');
    expect(body.external_id).toBe('inc-42');
    expect(config.headers).not.toHaveProperty('authorization');
  });
});
