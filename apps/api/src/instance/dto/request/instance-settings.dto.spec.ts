import { plainToInstance } from 'class-transformer';
import { validate } from 'class-validator';
import { UpdateMailSettingsDto } from './update-mail-settings.dto';
import { UpdateOAuthSettingsDto } from './update-oauth-settings.dto';
import { UpdateRegistrationSettingsDto } from './update-registration-settings.dto';

// The same options as the global ValidationPipe in main.ts.
const check = async <T extends object>(cls: new () => T, body: unknown) => {
  const instance = plainToInstance(cls, body, { enableImplicitConversion: true });
  const errors = await validate(instance, { whitelist: true, forbidNonWhitelisted: true });
  return { instance, invalid: errors.length > 0 };
};

describe('UpdateMailSettingsDto', () => {
  it('accepts an empty body: nothing to change', async () => {
    expect((await check(UpdateMailSettingsDto, {})).invalid).toBe(false);
  });

  it('tells an absent secret from null (clear) and from a string (replace)', async () => {
    const absent = await check(UpdateMailSettingsDto, { smtp: { host: 'smtp.example.com' } });
    const cleared = await check(UpdateMailSettingsDto, { smtp: { password: null } });
    const replaced = await check(UpdateMailSettingsDto, { smtp: { password: 'new' } });

    expect(absent.invalid).toBe(false);
    expect(absent.instance.smtp?.password).toBeUndefined();
    expect(cleared.invalid).toBe(false);
    expect(cleared.instance.smtp?.password).toBeNull();
    expect(replaced.invalid).toBe(false);
    expect(replaced.instance.smtp?.password).toBe('new');
  });

  it('rejects an empty string for every secret and clearable field', async () => {
    for (const body of [
      { smtp: { password: '' } },
      { smtp: { user: '' } },
      { resendApiKey: '' },
    ]) {
      expect((await check(UpdateMailSettingsDto, body)).invalid).toBe(true);
    }
  });

  it('accepts null to clear the Resend key and the SMTP user', async () => {
    expect((await check(UpdateMailSettingsDto, { resendApiKey: null })).invalid).toBe(false);
    expect((await check(UpdateMailSettingsDto, { smtp: { user: null } })).invalid).toBe(false);
  });

  it('rejects null for fields that cannot be cleared', async () => {
    for (const body of [
      { driver: null },
      { fromEmail: null },
      { smtp: { host: null } },
      { smtp: { port: null } },
      { smtp: null },
      { force: null },
      { currentPassword: null },
    ]) {
      expect((await check(UpdateMailSettingsDto, body)).invalid).toBe(true);
    }
  });

  it('rejects bad values and unknown fields', async () => {
    for (const body of [
      { driver: 'sendmail' },
      { fromEmail: 'not-an-email' },
      { smtp: { port: 70000 } },
      { smtp: { port: 0 } },
      { smtp: { port: 'abc' } },
      { smtp: { host: 'https://evil.example/path' } },
      { smtp: { host: 'a b' } },
      { to: 'someone@example.com' },
      { smtp: { unknown: 1 } },
    ]) {
      expect((await check(UpdateMailSettingsDto, body)).invalid).toBe(true);
    }
  });
});

describe('UpdateOAuthSettingsDto', () => {
  it('tells an absent client secret from null and a string, and rejects an empty one', async () => {
    expect((await check(UpdateOAuthSettingsDto, { enabled: false })).invalid).toBe(false);
    expect((await check(UpdateOAuthSettingsDto, { clientSecret: null })).instance.clientSecret).toBeNull();
    expect((await check(UpdateOAuthSettingsDto, { clientSecret: 's' })).invalid).toBe(false);
    expect((await check(UpdateOAuthSettingsDto, { clientSecret: '' })).invalid).toBe(true);
  });

  it('allows clearing the redirect URI, but not an invalid or non-http one', async () => {
    expect((await check(UpdateOAuthSettingsDto, { redirectUri: null })).invalid).toBe(false);
    expect((await check(UpdateOAuthSettingsDto, { redirectUri: 'https://a.example/cb' })).invalid).toBe(false);
    expect((await check(UpdateOAuthSettingsDto, { redirectUri: 'javascript:alert(1)' })).invalid).toBe(true);
    expect((await check(UpdateOAuthSettingsDto, { redirectUri: '' })).invalid).toBe(true);
  });

  it('rejects null and an empty value for the client id and for enabled', async () => {
    for (const body of [{ clientId: null }, { clientId: '' }, { enabled: null }]) {
      expect((await check(UpdateOAuthSettingsDto, body)).invalid).toBe(true);
    }
  });
});

describe('UpdateRegistrationSettingsDto', () => {
  it('requires a boolean', async () => {
    expect((await check(UpdateRegistrationSettingsDto, { registrationOpen: true })).invalid).toBe(false);
    expect((await check(UpdateRegistrationSettingsDto, {})).invalid).toBe(true);
    expect((await check(UpdateRegistrationSettingsDto, { registrationOpen: null })).invalid).toBe(true);
  });
});
