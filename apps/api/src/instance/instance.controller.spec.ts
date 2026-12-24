import { LicenseFeature } from '@statter/utils';
import { ConfigService } from '@nestjs/config';
import { settingsFromConfig } from '../core/modules/instance-settings/lib/settings-from-config';
import type { InstanceSettingsProvider } from '../core/modules/instance-settings/instance-settings.provider';
import { setEditionState } from '../core/lib/edition-state';
import { useDeploymentMode } from '../core/lib/test-mode';
import { StorageService } from '../core/modules/storage/storage.service';
import { UsersService } from '../users/users.service';
import { InstanceController } from './instance.controller';

const controllerWith = (
  values: Record<string, unknown>,
  { users = 0, uploads = false }: { users?: number; uploads?: boolean } = {}
) => {
  const configService = {
    get: (key: string) => values[key],
    getOrThrow: (key: string) => values[key],
  } as unknown as ConfigService;
  const countAll = jest.fn().mockResolvedValue(users);
  const controller = new InstanceController(
    configService,
    { snapshot: () => settingsFromConfig(configService) } as unknown as InstanceSettingsProvider,
    { countAll } as unknown as UsersService,
    { isEnabled: uploads } as unknown as StorageService
  );
  return { controller, countAll };
};

describe('InstanceController', () => {
  it('describes a cloud instance', async () => {
    const { controller, countAll } = controllerWith(
      {
        'deployment.mode': 'cloud',
        'oauth.google.clientId': 'g-id',
        'oauth.github.clientId': '',
        'statusPage.publicBaseUrl': 'https://status.example.com',
        'mail.driver': 'resend',
        'mail.resendApiKey': 're_key',
      },
      { uploads: true }
    );

    expect(await controller.getConfig()).toEqual({
      deploymentMode: 'cloud',
      edition: 'cloud',
      oauthProviders: { google: true, github: false, gitlab: false },
      statusPageBaseUrl: null,
      registrationOpen: true,
      needsBootstrap: false,
      mailConfigured: true,
      uploadsEnabled: true,
      features: expect.objectContaining({ audit_log: false, sso: false }),
    });
    expect(countAll).not.toHaveBeenCalled();
  });

  it('exposes the status page base URL on self-hosted only', async () => {
    const { controller } = controllerWith(
      {
        'deployment.mode': 'self-hosted',
        'statusPage.publicBaseUrl': 'https://status.example.com',
      },
      { users: 1 }
    );

    expect((await controller.getConfig()).statusPageBaseUrl).toBe('https://status.example.com');
  });

  it('describes an empty self-hosted instance as needing its first admin', async () => {
    const { controller } = controllerWith(
      {
        'deployment.mode': 'self-hosted',
        'oauth.gitlab.clientId': 'gl-id',
        'oauth.gitlab.clientSecret': 'secret',
        'statusPage.publicBaseUrl': '',
        'mail.driver': 'log',
      },
      { users: 0 }
    );

    const result = await controller.getConfig();

    expect(result).toEqual({
      deploymentMode: 'self-hosted',
      edition: 'community',
      oauthProviders: { google: false, github: false, gitlab: true },
      statusPageBaseUrl: null,
      registrationOpen: true,
      needsBootstrap: true,
      mailConfigured: false,
      uploadsEnabled: false,
      features: expect.objectContaining({ audit_log: false }),
    });
    expect(Object.keys(result).sort()).toEqual([
      'deploymentMode',
      'edition',
      'features',
      'mailConfigured',
      'needsBootstrap',
      'oauthProviders',
      'registrationOpen',
      'statusPageBaseUrl',
      'uploadsEnabled',
    ]);
  });

  it('reports registration closed on a populated self-hosted instance', async () => {
    const { controller } = controllerWith(
      {
        'deployment.mode': 'self-hosted',
        'mail.driver': 'smtp',
        'mail.smtp.host': 'smtp.example.com',
      },
      { users: 3 }
    );

    expect(await controller.getConfig()).toMatchObject({
      registrationOpen: false,
      needsBootstrap: false,
      mailConfigured: true,
    });
  });

  it('reports registration open when the operator opened it', async () => {
    const { controller } = controllerWith(
      { 'deployment.mode': 'self-hosted', 'deployment.registrationOpen': true },
      { users: 3 }
    );

    expect(await controller.getConfig()).toMatchObject({ registrationOpen: true });
  });

  it('treats smtp without a host and resend without a key as unconfigured', async () => {
    const smtp = controllerWith({ 'deployment.mode': 'self-hosted', 'mail.driver': 'smtp' });
    const resend = controllerWith({ 'deployment.mode': 'self-hosted', 'mail.driver': 'resend' });

    expect((await smtp.controller.getConfig()).mailConfigured).toBe(false);
    expect((await resend.controller.getConfig()).mailConfigured).toBe(false);
  });

  describe('licensed edition', () => {
    const mode = useDeploymentMode();
    afterEach(mode.restore);

    it('reports community with no features', async () => {
      mode.set('self-hosted');
      const { controller } = controllerWith({ 'deployment.mode': 'self-hosted' }, { users: 1 });
      const result = await controller.getConfig();
      expect(result.edition).toBe('community');
      expect(Object.values(result.features).every((value) => value === false)).toBe(true);
    });

    it('reports enterprise and its features from the edition state', async () => {
      mode.set('self-hosted');
      setEditionState({
        edition: 'enterprise',
        state: 'active',
        features: Object.values(LicenseFeature),
        expiresAt: null,
        graceEndsAt: null,
      });
      const { controller } = controllerWith({ 'deployment.mode': 'self-hosted' }, { users: 1 });
      const result = await controller.getConfig();
      expect(result.edition).toBe('enterprise');
      expect(Object.values(result.features).every((value) => value === true)).toBe(true);
      expect(JSON.stringify(result)).not.toMatch(/fingerprint|expiresAt|licenseKey/);
    });

    it('keeps every feature false on cloud even if the holder says enterprise', async () => {
      mode.set('cloud');
      setEditionState({
        edition: 'enterprise',
        state: 'active',
        features: [],
        expiresAt: null,
        graceEndsAt: null,
      });
      const { controller } = controllerWith({ 'deployment.mode': 'cloud' });
      const result = await controller.getConfig();
      expect(result.edition).toBe('cloud');
      expect(Object.values(result.features).every((value) => value === false)).toBe(true);
    });
  });
});
