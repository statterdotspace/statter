import {
  buildSnapshot,
  snapshotFromRow,
} from '../../core/modules/instance-settings/lib/settings-snapshot';
import { fakeSnapshot } from '../../core/modules/instance-settings/testing/fake-settings';
import { parseKeyring, openSecretWithKeyring } from '@statter/utils';
import type { UpdateMailSettingsDto } from '../dto/request/update-mail-settings.dto';
import type { UpdateOAuthSettingsDto } from '../dto/request/update-oauth-settings.dto';
import { buildSettingsResponse } from './build-settings-response';
import { isSensitiveMailChange, isSensitiveOAuthChange } from './is-sensitive-change';
import { mergeMailSettings } from './merge-mail-settings';
import { mergeOAuthSettings } from './merge-oauth-settings';
import { mailRowPatch, oauthRowPatch } from './to-row-patch';
import { validateMailSettings, validateOAuthSettings } from './validate-mail-settings';

const KEYRING = parseKeyring(`k1:${Buffer.alloc(32, 7).toString('base64')}`);
const mail = (patch: object) => patch as UpdateMailSettingsDto;
const oauth = (patch: object) => patch as UpdateOAuthSettingsDto;

const smtpCurrent = () =>
  fakeSnapshot({
    mail: {
      driver: 'smtp',
      fromEmail: 'ops@example.com',
      smtp: { host: 'smtp.example.com', user: 'mailer', password: 'old-pass' },
    },
  }).mail;

describe('mergeMailSettings', () => {
  it('keeps everything for an empty patch', () => {
    const merged = mergeMailSettings(smtpCurrent(), mail({}));
    expect(merged).toMatchObject({
      driver: 'smtp',
      fromEmail: 'ops@example.com',
      smtp: { host: 'smtp.example.com', user: 'mailer', password: 'old-pass', port: 587 },
      secretState: { smtpPassword: 'set', resendApiKey: 'unset' },
    });
  });

  it('keeps / replaces / clears a secret for absent / string / null', () => {
    expect(mergeMailSettings(smtpCurrent(), mail({ smtp: { host: 'x.example' } })).smtp.password).toBe('old-pass');
    const replaced = mergeMailSettings(smtpCurrent(), mail({ smtp: { password: 'new' } }));
    expect(replaced.smtp.password).toBe('new');
    expect(replaced.secretState?.smtpPassword).toBe('set');
    const cleared = mergeMailSettings(smtpCurrent(), mail({ smtp: { password: null } }));
    expect(cleared.smtp.password).toBe('');
    expect(cleared.secretState?.smtpPassword).toBe('unset');
  });

  it('clears the user with null and applies the plain fields', () => {
    const merged = mergeMailSettings(
      smtpCurrent(),
      mail({ driver: 'resend', resendApiKey: 're_1', smtp: { user: null, port: 25, secure: true } })
    );
    expect(merged).toMatchObject({
      driver: 'resend',
      resendApiKey: 're_1',
      smtp: { user: '', port: 25, secure: true },
    });
  });

  it('does not mark an untouched unreadable secret as set', () => {
    const current = buildSnapshot({
      source: 'database',
      registrationOpen: false,
      mail: {
        driver: 'smtp',
        fromEmail: 'a@b.co',
        resendApiKey: '',
        smtp: { host: 'h', port: 587, secure: false, requireTls: true, user: '', password: '' },
        secretState: { resendApiKey: 'unset', smtpPassword: 'unreadable' },
      },
      oauth: fakeSnapshot().oauth as never,
    }).mail;
    expect(mergeMailSettings(current, mail({ fromEmail: 'c@d.co' })).secretState?.smtpPassword).toBe('unreadable');
  });
});

describe('mergeOAuthSettings', () => {
  const current = fakeSnapshot({
    oauth: { google: { enabled: true, clientId: 'id', clientSecret: 'sec', redirectUri: 'https://a/cb' } },
  }).oauth.google;

  it('keeps, replaces and clears the secret; null redirect falls back to the default', () => {
    expect(mergeOAuthSettings(current, oauth({})).clientSecret).toBe('sec');
    expect(mergeOAuthSettings(current, oauth({ clientSecret: 'n' })).clientSecret).toBe('n');
    const cleared = mergeOAuthSettings(current, oauth({ clientSecret: null, redirectUri: null }));
    expect(cleared).toMatchObject({ clientSecret: '', redirectUri: '', secretState: 'unset' });
  });
});

describe('validateMailSettings', () => {
  const base = { fromEmail: '', resendApiKey: '', smtp: { host: '' } };

  it('needs nothing for the log driver', () => {
    expect(validateMailSettings({ ...base, driver: 'log' })).toEqual([]);
  });

  it('smtp needs host and from', () => {
    expect(validateMailSettings({ ...base, driver: 'smtp' })).toEqual([
      'fromEmail is required',
      'smtp.host is required',
    ]);
    expect(
      validateMailSettings({ ...base, driver: 'smtp', fromEmail: 'a@b.co', smtp: { host: 'h' } })
    ).toEqual([]);
  });

  it('resend needs key and from', () => {
    expect(validateMailSettings({ ...base, driver: 'resend' })).toEqual([
      'fromEmail is required',
      'resendApiKey is required',
    ]);
    expect(
      validateMailSettings({ ...base, driver: 'resend', fromEmail: 'a@b.co', resendApiKey: 'k' })
    ).toEqual([]);
  });
});

describe('validateOAuthSettings', () => {
  it('an enabled provider needs id and secret; a disabled one needs nothing', () => {
    expect(validateOAuthSettings({ enabled: false, clientId: '', clientSecret: '' })).toEqual([]);
    expect(validateOAuthSettings({ enabled: true, clientId: '', clientSecret: '' })).toHaveLength(2);
    expect(validateOAuthSettings({ enabled: true, clientId: 'i', clientSecret: '' })).toHaveLength(1);
    expect(validateOAuthSettings({ enabled: true, clientId: 'i', clientSecret: 's' })).toEqual([]);
  });
});

describe('isSensitive*Change', () => {
  const current = smtpCurrent();

  it('flags host, user, password and the Resend key', () => {
    expect(isSensitiveMailChange(current, mail({ smtp: { host: 'other.example' } }))).toBe(true);
    expect(isSensitiveMailChange(current, mail({ smtp: { user: 'someone' } }))).toBe(true);
    expect(isSensitiveMailChange(current, mail({ smtp: { user: null } }))).toBe(true);
    expect(isSensitiveMailChange(current, mail({ smtp: { password: 'x' } }))).toBe(true);
    expect(isSensitiveMailChange(current, mail({ smtp: { password: null } }))).toBe(true);
    expect(isSensitiveMailChange(current, mail({ resendApiKey: 'k' }))).toBe(true);
  });

  it('flags a changed TLS mode (secure / requireTls), not a re-sent unchanged one', () => {
    expect(isSensitiveMailChange(current, mail({ smtp: { requireTls: false } }))).toBe(true);
    expect(isSensitiveMailChange(current, mail({ smtp: { secure: true } }))).toBe(true);
    expect(isSensitiveMailChange(current, mail({ smtp: { requireTls: true, secure: false } }))).toBe(false);
  });

  it('does not flag the rest, nor a re-sent unchanged host or user', () => {
    expect(isSensitiveMailChange(current, mail({}))).toBe(false);
    expect(isSensitiveMailChange(current, mail({ driver: 'log', fromEmail: 'a@b.co' }))).toBe(false);
    expect(isSensitiveMailChange(current, mail({ smtp: { port: 25 } }))).toBe(false);
    expect(isSensitiveMailChange(current, mail({ smtp: { host: 'smtp.example.com', user: 'mailer' } }))).toBe(false);
  });

  it('flags an OAuth client id change and any client secret, not enabled/redirect', () => {
    const google = fakeSnapshot({ oauth: { google: { clientId: 'id' } } }).oauth.google;
    expect(isSensitiveOAuthChange(google, oauth({ clientId: 'other' }))).toBe(true);
    expect(isSensitiveOAuthChange(google, oauth({ clientSecret: 's' }))).toBe(true);
    expect(isSensitiveOAuthChange(google, oauth({ clientSecret: null }))).toBe(true);
    expect(isSensitiveOAuthChange(google, oauth({ clientId: 'id', enabled: true }))).toBe(false);
    expect(isSensitiveOAuthChange(google, oauth({ redirectUri: 'https://a/b' }))).toBe(false);
  });
});

describe('row patches', () => {
  it('write only the named columns, secrets sealed', () => {
    const patch = mailRowPatch(mail({ smtp: { password: 'pw', user: null } }), KEYRING);
    expect(Object.keys(patch).sort()).toEqual(['mailSmtpPasswordEnc', 'mailSmtpUser']);
    expect(patch.mailSmtpUser).toBeNull();
    expect(patch.mailSmtpPasswordEnc).not.toContain('pw');
    expect(openSecretWithKeyring(patch.mailSmtpPasswordEnc as string, KEYRING)).toBe('pw');
  });

  it('null clears a secret column; an absent secret leaves it out of the patch', () => {
    expect(mailRowPatch(mail({ resendApiKey: null }), KEYRING)).toEqual({ mailResendApiKeyEnc: null });
    expect(mailRowPatch(mail({ fromEmail: 'a@b.co' }), KEYRING)).toEqual({ mailFromEmail: 'a@b.co' });
    expect(mailRowPatch(mail({}), KEYRING)).toEqual({});
  });

  it('map each provider to its own columns', () => {
    expect(oauthRowPatch('github', oauth({ enabled: true, redirectUri: null }), KEYRING)).toEqual({
      oauthGithubEnabled: true,
      oauthGithubRedirectUri: null,
    });
    const google = oauthRowPatch('google', oauth({ clientId: 'i', clientSecret: 's' }), KEYRING);
    expect(Object.keys(google).sort()).toEqual(['oauthGoogleClientId', 'oauthGoogleClientSecretEnc']);
  });

  it('round-trips through snapshotFromRow', () => {
    const row = {
      id: 1, registrationOpen: false, mailDriver: 'smtp', mailFromEmail: 'a@b.co',
      mailSmtpHost: 'h', mailSmtpPort: 587, mailSmtpSecure: false, mailSmtpRequireTls: true,
      mailSmtpUser: null, mailSmtpPasswordEnc: null, mailResendApiKeyEnc: null,
      oauthGoogleEnabled: false, oauthGoogleClientId: null, oauthGoogleClientSecretEnc: null, oauthGoogleRedirectUri: null,
      oauthGithubEnabled: false, oauthGithubClientId: null, oauthGithubClientSecretEnc: null, oauthGithubRedirectUri: null,
      ...mailRowPatch(mail({ smtp: { password: 'pw' } }), KEYRING),
    };
    expect(snapshotFromRow(row as never, KEYRING).mail.smtp.password).toBe('pw');
  });
});

describe('buildSettingsResponse', () => {
  const FRONTEND = 'https://statter.example.com';
  const snapshot = fakeSnapshot({
    mail: {
      driver: 'smtp',
      fromEmail: 'ops@example.com',
      resendApiKey: 're_SECRET_KEY',
      smtp: { host: 'smtp.example.com', user: 'mailer', password: 'SMTP_SECRET_PW' },
    },
    oauth: {
      google: { enabled: true, clientId: 'g-id', clientSecret: 'GOOGLE_SECRET' },
      github: { redirectUri: 'https://auth.example.com/gh' },
    },
  });

  it('never contains a secret value', () => {
    const json = JSON.stringify(buildSettingsResponse(snapshot, new Date(0), FRONTEND));
    for (const secret of ['re_SECRET_KEY', 'SMTP_SECRET_PW', 'GOOGLE_SECRET']) {
      expect(json).not.toContain(secret);
    }
  });

  it('carries the secret state, the client id and the effective callback URL', () => {
    const response = buildSettingsResponse(snapshot, null, FRONTEND);
    expect(response.mail.secretState).toEqual({ smtpPassword: 'set', resendApiKey: 'set' });
    expect(response.mail.configured).toBe(true);
    expect(response.oauth.google).toEqual({
      enabled: true,
      clientId: 'g-id',
      redirectUri: null,
      callbackUrl: 'https://statter.example.com/api/auth/google/callback',
      secretState: { clientSecret: 'set' },
    });
    expect(response.oauth.github.callbackUrl).toBe('https://auth.example.com/gh');
    expect(response.oauth.github.secretState).toEqual({ clientSecret: 'unset' });
  });
});
