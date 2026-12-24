import { ConfigService } from '@nestjs/config';
import { EventEmitter2 } from '@nestjs/event-emitter';
import type { InstanceSettingsOrm } from '@statter/database';
import { parseKeyring, sealSecretWithKeyring } from '@statter/utils';
import { INSTANCE_SETTINGS_CHANGED_EVENT } from './events/instance-settings-changed.event';
import { InstanceSettingsProvider } from './instance-settings.provider';
import { InstanceSettingsService } from './instance-settings.service';

const key = (fill: number) => Buffer.alloc(32, fill).toString('base64');
const KEYS = `k2:${key(2)},k1:${key(1)}`;
const OLD_KEYS_ONLY = `k1:${key(1)}`;
const keyringOf = (value: string) => parseKeyring(value);

const baseConfig: Record<string, unknown> = {
  'deployment.mode': 'self-hosted',
  'deployment.registrationOpen': true,
  'integrations.secretsKeys': KEYS,
  'mail.driver': 'smtp',
  'mail.fromEmail': 'ops@acme.test',
  'mail.resendApiKey': '',
  'mail.smtp.host': 'smtp.acme.test',
  'mail.smtp.port': 2525,
  'mail.smtp.secure': false,
  'mail.smtp.requireTls': true,
  'mail.smtp.user': 'mailer',
  'mail.smtp.password': 'smtp-secret',
  'oauth.google.clientId': 'g-id',
  'oauth.google.clientSecret': 'g-secret',
  'oauth.google.redirectUri': 'https://app.test/google',
  'oauth.github.clientId': '',
  'oauth.github.clientSecret': '',
  'oauth.github.redirectUri': '',
};

const emptyRow = (overrides: Partial<InstanceSettingsOrm> = {}) =>
  ({
    id: 1,
    registrationOpen: false,
    mailDriver: 'log',
    mailFromEmail: null,
    mailSmtpHost: null,
    mailSmtpPort: 587,
    mailSmtpSecure: false,
    mailSmtpRequireTls: true,
    mailSmtpUser: null,
    mailSmtpPasswordEnc: null,
    mailResendApiKeyEnc: null,
    oauthGoogleEnabled: false,
    oauthGoogleClientId: null,
    oauthGoogleClientSecretEnc: null,
    oauthGoogleRedirectUri: null,
    oauthGithubEnabled: false,
    oauthGithubClientId: null,
    oauthGithubClientSecretEnc: null,
    oauthGithubRedirectUri: null,
    updatedByUserId: null,
    ...overrides,
  }) as InstanceSettingsOrm;

const setup = (rows: InstanceSettingsOrm[], config: Record<string, unknown> = {}) => {
  const values = { ...baseConfig, ...config };
  const service = {
    ensureRow: jest.fn(),
    getRow: jest.fn(),
    update: jest.fn().mockResolvedValue(undefined),
    resealIfUnchanged: jest.fn().mockResolvedValue(true),
  };
  rows.forEach((row) => {
    service.ensureRow.mockResolvedValueOnce(row);
    service.getRow.mockResolvedValueOnce(row);
  });
  const emitAsync = jest.fn().mockResolvedValue([]);
  const configService = { get: (k: string) => values[k] } as unknown as ConfigService;
  const provider = new InstanceSettingsProvider(
    service as unknown as InstanceSettingsService,
    configService,
    { emitAsync } as unknown as EventEmitter2
  );
  return { provider, service, emitAsync };
};

describe('InstanceSettingsProvider', () => {
  describe('cloud', () => {
    it('serves the env settings and never touches the database', async () => {
      const { provider, service, emitAsync } = setup([], { 'deployment.mode': 'cloud' });

      await provider.onApplicationBootstrap();
      await provider.refresh();

      expect(provider.snapshot().source).toBe('env');
      expect(provider.snapshot().mail.smtp.host).toBe('smtp.acme.test');
      expect(service.ensureRow).not.toHaveBeenCalled();
      expect(service.getRow).not.toHaveBeenCalled();
      expect(service.update).not.toHaveBeenCalled();
      expect(emitAsync).not.toHaveBeenCalled();
    });
  });

  describe('self-hosted', () => {
    it('starts from safe defaults and ignores the environment', () => {
      const { provider } = setup([]);

      const snapshot = provider.snapshot();
      expect(snapshot.source).toBe('default');
      expect(snapshot.registrationOpen).toBe(false);
      expect(snapshot.mail.driver).toBe('log');
      expect(snapshot.mail.smtp.host).toBe('');
      expect(snapshot.oauth.google.enabled).toBe(false);
      expect(snapshot.oauth.google.clientSecret).toBe('');
    });

    it('serves the stored row as is, without copying the environment into it', async () => {
      const row = emptyRow({ mailDriver: 'resend', registrationOpen: true });
      const { provider, service } = setup([row]);

      await provider.onApplicationBootstrap();

      expect(service.update).not.toHaveBeenCalled();
      expect(provider.snapshot().source).toBe('database');
      expect(provider.snapshot().mail.driver).toBe('resend');
      expect(provider.snapshot().mail.smtp.host).toBe('');
      expect(provider.snapshot().registrationOpen).toBe(true);
      expect(provider.snapshot().oauth.google.enabled).toBe(false);
    });
  });

  describe('reseal', () => {
    it('re-seals values written with a retired key under the active one', async () => {
      const oldSealed = sealSecretWithKeyring('legacy-pass', keyringOf(OLD_KEYS_ONLY));
      const activeSealed = sealSecretWithKeyring('re_key', keyringOf(KEYS));
      const row = emptyRow({
        mailSmtpPasswordEnc: oldSealed,
        mailResendApiKeyEnc: activeSealed,
        updatedByUserId: 'user-1',
      });
      const { provider, service } = setup([row]);

      await provider.onApplicationBootstrap();

      expect(service.update).not.toHaveBeenCalled();
      expect(service.resealIfUnchanged).toHaveBeenCalledTimes(1);
      expect(service.resealIfUnchanged).toHaveBeenCalledWith(
        'mailSmtpPasswordEnc',
        oldSealed,
        expect.stringMatching(/^enc:v2:k2:/)
      );
      expect(provider.snapshot().mail.smtp.password).toBe('legacy-pass');
    });

    it('does not overwrite a value an admin saved meanwhile (conditional update lost)', async () => {
      const oldSealed = sealSecretWithKeyring('legacy-pass', keyringOf(OLD_KEYS_ONLY));
      const row = emptyRow({ mailSmtpPasswordEnc: oldSealed });
      const { provider, service } = setup([row]);
      service.resealIfUnchanged.mockResolvedValue(false);
      service.getRow.mockReset().mockResolvedValue(
        emptyRow({
          mailSmtpPasswordEnc: sealSecretWithKeyring('new-from-admin', keyringOf(KEYS)),
        })
      );

      await provider.onApplicationBootstrap();

      expect(service.update).not.toHaveBeenCalled();
      expect(provider.snapshot().mail.smtp.password).toBe('new-from-admin');
    });

    it('leaves values on the active key alone', async () => {
      const row = emptyRow({
        mailSmtpPasswordEnc: sealSecretWithKeyring('pass', keyringOf(KEYS)),
      });
      const { provider, service } = setup([row]);

      await provider.onApplicationBootstrap();

      expect(service.update).not.toHaveBeenCalled();
      expect(service.resealIfUnchanged).not.toHaveBeenCalled();
    });
  });

  describe('unreadable secrets', () => {
    const lostKeyRow = () =>
      emptyRow({
        mailSmtpPasswordEnc: sealSecretWithKeyring('pass', keyringOf(`k9:${key(9)}`)),
        oauthGoogleClientSecretEnc: sealSecretWithKeyring('g', keyringOf(KEYS)),
      });

    it('treats a secret that cannot be opened as unset and says so in secretState', async () => {
      const { provider, service } = setup([lostKeyRow()]);

      await provider.onApplicationBootstrap();

      const snapshot = provider.snapshot();
      expect(snapshot.mail.smtp.password).toBe('');
      expect(snapshot.mail.secretState).toEqual({ resendApiKey: 'unset', smtpPassword: 'unreadable' });
      expect(snapshot.oauth.google.secretState.clientSecret).toBe('set');
      expect(snapshot.oauth.google.clientSecret).toBe('g');
      expect(service.update).not.toHaveBeenCalled();
    });

    it('logs the secret name but never the sealed value', async () => {
      const row = lostKeyRow();
      const { provider } = setup([row]);
      const error = jest.spyOn(provider['logger'], 'error').mockImplementation();

      await provider.onApplicationBootstrap();

      const message = String(error.mock.calls[0][0]);
      expect(message).toContain('mail.smtp.password');
      expect(message).not.toContain(row.mailSmtpPasswordEnc as string);
      expect(message).not.toContain('k9');
    });
  });

  describe('fallback to defaults', () => {
    it('keeps the defaults and logs only the error code when the database fails', async () => {
      const { provider, service, emitAsync } = setup([]);
      service.ensureRow.mockRejectedValue(
        Object.assign(new Error('connect postgres://user:hunter2@db/statter'), { code: 'ECONNREFUSED' })
      );
      const error = jest.spyOn(provider['logger'], 'error').mockImplementation();

      await provider.onApplicationBootstrap();
      await provider.refresh();

      expect(provider.snapshot().source).toBe('default');
      expect(provider.snapshot().mail.driver).toBe('log');
      expect(emitAsync).not.toHaveBeenCalled();
      const messages = error.mock.calls.map(([message]) => String(message));
      expect(messages).toHaveLength(2);
      messages.forEach((message) => {
        expect(message).toContain('ECONNREFUSED');
        expect(message).not.toContain('hunter2');
      });
    });

    it('keeps the last loaded settings when a later refresh fails', async () => {
      const row = emptyRow({ mailDriver: 'log' });
      const { provider, service } = setup([row]);
      await provider.onApplicationBootstrap();
      service.ensureRow.mockRejectedValue(new Error('db down'));
      jest.spyOn(provider['logger'], 'error').mockImplementation();

      await provider.refresh();

      expect(provider.snapshot().source).toBe('database');
      expect(provider.snapshot().mail.driver).toBe('log');
    });
  });

  describe('INSTANCE_SETTINGS_CHANGED_EVENT', () => {
    it('fires only when the effective settings change', async () => {
      const first = emptyRow({ mailDriver: 'log' });
      const changed = emptyRow({ mailDriver: 'resend' });
      const { provider, emitAsync } = setup([first, first, changed]);

      await provider.onApplicationBootstrap(); // 'log' row equals the defaults: no event
      await provider.refresh(); // unchanged
      await provider.refresh(); // driver changed

      expect(emitAsync).toHaveBeenCalledTimes(1);
      expect(emitAsync).toHaveBeenCalledWith(
        INSTANCE_SETTINGS_CHANGED_EVENT,
        expect.objectContaining({ fingerprint: expect.any(String) })
      );
    });

    it('only logs a failing listener', async () => {
      const row = emptyRow({ mailDriver: 'resend' });
      const { provider, emitAsync } = setup([row]);
      emitAsync.mockRejectedValueOnce(new Error('boom'));
      jest.spyOn(provider['logger'], 'error').mockImplementation();

      await expect(provider.onApplicationBootstrap()).resolves.toBeUndefined();
    });
  });
});
