import type { InstanceSettingsProvider } from '../instance-settings.provider';
import type { InstanceSettingsSnapshot } from '../instance-settings.types';
import {
  buildSnapshot,
  type MailValues,
  type OAuthValues,
  type SnapshotValues,
} from '../lib/settings-snapshot';

const EMPTY_OAUTH: OAuthValues = {
  enabled: false,
  clientId: '',
  clientSecret: '',
  redirectUri: '',
};

const EMPTY_MAIL: MailValues = {
  driver: 'log',
  fromEmail: '',
  resendApiKey: '',
  smtp: { host: '', port: 587, secure: false, requireTls: true, user: '', password: '' },
};

export interface FakeSettingsValues {
  registrationOpen?: boolean;
  mail?: Partial<Omit<MailValues, 'smtp'>> & { smtp?: Partial<MailValues['smtp']> };
  oauth?: Partial<Record<'google' | 'github', Partial<OAuthValues>>>;
}

/** Snapshot for specs: everything off unless the test says otherwise. */
export const fakeSnapshot = (values: FakeSettingsValues = {}): InstanceSettingsSnapshot => {
  const input: SnapshotValues = {
    source: 'database',
    registrationOpen: values.registrationOpen ?? false,
    mail: {
      ...EMPTY_MAIL,
      ...values.mail,
      smtp: { ...EMPTY_MAIL.smtp, ...values.mail?.smtp },
    },
    oauth: {
      google: { ...EMPTY_OAUTH, ...values.oauth?.google },
      github: { ...EMPTY_OAUTH, ...values.oauth?.github },
    },
  };
  return buildSnapshot(input);
};

/** Provider whose snapshot the test can swap, like a refresh would. */
export const fakeSettingsProvider = (values: FakeSettingsValues = {}) => {
  let current = fakeSnapshot(values);
  const provider = { snapshot: jest.fn(() => current) };
  return {
    provider: provider as unknown as InstanceSettingsProvider,
    set: (next: FakeSettingsValues) => {
      current = fakeSnapshot(next);
    },
  };
};
