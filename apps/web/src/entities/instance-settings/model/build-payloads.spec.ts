import { KEEP_SECRET } from '@/shared/lib/secret-field';
import {
  buildMailPayload,
  buildOAuthPayload,
  hasSensitiveMailChange,
  hasSensitiveOAuthChange,
  type MailFormState,
  type OAuthFormState,
} from './build-payloads';
import type { MailSettings, OAuthProviderSettings } from './types';

const savedMail: MailSettings = {
  driver: 'smtp',
  fromEmail: 'noreply@example.com',
  configured: true,
  smtp: { host: 'smtp.example.com', port: 587, secure: false, requireTls: true, user: 'mailer' },
  secretState: { smtpPassword: 'set', resendApiKey: 'unset' },
};

const mailForm = (overrides: Partial<MailFormState> = {}): MailFormState => ({
  driver: 'smtp',
  fromEmail: 'noreply@example.com',
  smtpHost: 'smtp.example.com',
  smtpPort: '587',
  smtpSecure: false,
  smtpRequireTls: true,
  smtpUser: 'mailer',
  smtpPassword: KEEP_SECRET,
  resendApiKey: KEEP_SECRET,
  ...overrides,
});

describe('buildMailPayload', () => {
  it('is empty when nothing changed', () => {
    expect(buildMailPayload(mailForm(), savedMail)).toEqual({});
  });

  it('sends only the changed fields', () => {
    expect(
      buildMailPayload(mailForm({ fromEmail: 'new@example.com', smtpPort: '465' }), savedMail)
    ).toEqual({ fromEmail: 'new@example.com', smtp: { port: 465 } });
  });

  it('maps secrets: keep omits, replace sends, clear sends null', () => {
    const payload = buildMailPayload(
      mailForm({
        smtpPassword: { mode: 'replace', value: 'pw' },
        resendApiKey: { mode: 'clear', value: '' },
      }),
      savedMail
    );
    expect(payload.smtp).toEqual({ password: 'pw' });
    expect(payload.resendApiKey).toBeNull();
  });

  it('clears the SMTP user with null, never with an empty string', () => {
    expect(buildMailPayload(mailForm({ smtpUser: ' ' }), savedMail).smtp).toEqual({ user: null });
  });
});

describe('hasSensitiveMailChange', () => {
  it('flags host, user, password and the Resend key only', () => {
    expect(hasSensitiveMailChange({ fromEmail: 'a@b.co', smtp: { port: 25 } })).toBe(false);
    expect(hasSensitiveMailChange({ smtp: { host: 'h' } })).toBe(true);
    expect(hasSensitiveMailChange({ smtp: { user: null } })).toBe(true);
    expect(hasSensitiveMailChange({ smtp: { password: 'x' } })).toBe(true);
    expect(hasSensitiveMailChange({ resendApiKey: null })).toBe(true);
  });
});

const savedOAuth: OAuthProviderSettings = {
  enabled: false,
  clientId: 'id',
  redirectUri: null,
  callbackUrl: 'https://x/api/auth/google/callback',
  secretState: { clientSecret: 'set' },
};

const oauthForm = (overrides: Partial<OAuthFormState> = {}): OAuthFormState => ({
  enabled: false,
  clientId: 'id',
  clientSecret: KEEP_SECRET,
  redirectUri: '',
  ...overrides,
});

describe('buildOAuthPayload', () => {
  it('is empty when nothing changed', () => {
    expect(buildOAuthPayload(oauthForm(), savedOAuth)).toEqual({});
  });

  it('sends the changes and resets the callback to the default with null', () => {
    const saved = { ...savedOAuth, redirectUri: 'https://custom/cb' };
    expect(
      buildOAuthPayload(
        oauthForm({ enabled: true, clientSecret: { mode: 'replace', value: 's' }, redirectUri: '' }),
        saved
      )
    ).toEqual({ enabled: true, clientSecret: 's', redirectUri: null });
  });
});

describe('hasSensitiveOAuthChange', () => {
  it('flags a new client id or secret, not the toggle', () => {
    expect(hasSensitiveOAuthChange({ enabled: true }, oauthForm())).toBe(false);
    expect(hasSensitiveOAuthChange({ clientId: 'n' }, oauthForm())).toBe(true);
    expect(
      hasSensitiveOAuthChange({ clientSecret: null }, oauthForm({ clientSecret: { mode: 'clear', value: '' } }))
    ).toBe(true);
  });
});
