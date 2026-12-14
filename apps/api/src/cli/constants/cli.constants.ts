export const EXIT = {
  OK: 0,
  FAILURE: 1,
  USAGE: 2,
  CONFIG: 3,
  NOT_FOUND: 4,
} as const;

export const MIN_ADMIN_PASSWORD_LENGTH = 12;
export const MAIL_SEND_TIMEOUT_MS = 15_000;
export const TEST_MAIL_SUBJECT = 'Statter test email';
export const TEST_MAIL_BODY = 'This is a test message from your Statter instance.';
export const LICENSE_APPLY_NOTICE = 'The running API applies this within a minute.';

export const USAGE = {
  root: 'usage: cli <validate-env|send-test-mail|mail-status|reset-admin-password|list-admins|license-status|activate-license|deactivate-license> [flags]',
  validateEnv: 'usage: cli validate-env',
  sendTestMail: 'usage: cli send-test-mail --to <email>',
  mailStatus: 'usage: cli mail-status',
  resetAdminPassword: 'usage: cli reset-admin-password --email <email> [--password-stdin]',
  listAdmins: 'usage: cli list-admins',
  licenseStatus: 'usage: cli license-status',
  activateLicense: 'usage: cli activate-license --key-stdin (the key is read from stdin)',
  deactivateLicense: 'usage: cli deactivate-license',
} as const;
