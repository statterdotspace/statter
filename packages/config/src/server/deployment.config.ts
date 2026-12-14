import { registerAs } from '@nestjs/config';
import { parseDeploymentMode } from '@statter/utils';

const parseHistoryDays = (raw: string | undefined): number | undefined => {
  const value = raw?.trim();
  if (!value) return;

  const days = Number(value);
  if (!Number.isInteger(days) || days < 1) {
    throw new Error(`Invalid RETENTION_HISTORY_DAYS "${value}". Expected an integer >= 1`);
  }

  return days;
};

export default registerAs('deployment', () => ({
  mode: parseDeploymentMode(process.env['DEPLOYMENT_MODE']),
  // Self-hosted only: lets anyone register instead of just the first user and invitees.
  registrationOpen: process.env['REGISTRATION_OPEN'] === 'true',
  // Self-hosted only: seeds the first administrator on an empty database.
  bootstrapAdminEmail: process.env['BOOTSTRAP_ADMIN_EMAIL'] ?? '',
  bootstrapAdminPassword: process.env['BOOTSTRAP_ADMIN_PASSWORD'] ?? '',
  // Self-hosted only: fallback license token (the UI path is Settings → License).
  licenseKey: process.env['LICENSE_KEY']?.trim() ?? '',
  historyDays: parseHistoryDays(process.env['RETENTION_HISTORY_DAYS']),
}));
