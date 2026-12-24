import type { ConfigService } from '@nestjs/config';
import { settingsFromConfig } from './settings-from-config';

const configOf = (values: Record<string, unknown>) =>
  ({ get: (key: string) => values[key] }) as unknown as ConfigService;

const values = {
  'mail.driver': 'smtp',
  'mail.fromEmail': 'ops@acme.test',
  'mail.resendApiKey': 're_secret',
  'mail.smtp.host': 'smtp.acme.test',
  'mail.smtp.port': 587,
  'mail.smtp.user': 'mailer',
  'mail.smtp.password': 'smtp-secret',
  'oauth.google.clientId': 'g-id',
  'oauth.google.clientSecret': 'g-secret',
  'oauth.github.clientId': '',
  'oauth.github.clientSecret': '',
};

describe('settingsFromConfig', () => {
  it('treats the template sender noreply@example.com as empty', () => {
    const snapshot = settingsFromConfig(
      configOf({ ...values, 'mail.fromEmail': 'noreply@example.com' })
    );
    expect(snapshot.mail.fromEmail).toBe('');
  });

  it('switches OAuth on by the client id and reports secret state', () => {
    const { oauth } = settingsFromConfig(configOf(values));
    expect(oauth.google.enabled).toBe(true);
    expect(oauth.google.secretState.clientSecret).toBe('set');
    expect(oauth.github.enabled).toBe(false);
    expect(oauth.github.secretState.clientSecret).toBe('unset');
  });

  it('is frozen', () => {
    const snapshot = settingsFromConfig(configOf(values));
    expect(Object.isFrozen(snapshot)).toBe(true);
    expect(Object.isFrozen(snapshot.mail)).toBe(true);
    expect(Object.isFrozen(snapshot.mail.smtp)).toBe(true);
    expect(Object.isFrozen(snapshot.oauth.google)).toBe(true);
  });

  it('keeps secrets out of JSON.stringify, but exposes them to consumers', () => {
    const snapshot = settingsFromConfig(configOf(values));
    const json = JSON.stringify(snapshot);

    expect(json).not.toContain('smtp-secret');
    expect(json).not.toContain('re_secret');
    expect(json).not.toContain('g-secret');
    expect(JSON.parse(json).mail.secretState).toEqual({
      resendApiKey: 'set',
      smtpPassword: 'set',
    });
    expect(JSON.parse(json).oauth.google).toMatchObject({ clientId: 'g-id', enabled: true });
    expect(snapshot.mail.smtp.password).toBe('smtp-secret');
    expect(snapshot.oauth.google.clientSecret).toBe('g-secret');
  });
});
