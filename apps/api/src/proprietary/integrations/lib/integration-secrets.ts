// SPDX-License-Identifier: LicenseRef-Statter-Proprietary
import { randomBytes } from 'crypto';
import { openSecretWithKeyring, sealSecretWithKeyring, SecretKeyring } from '@statter/utils';
import { IntegrationCredentials } from '../providers/issue-tracker-provider.interface';

const WEBHOOK_SECRET_BYTES = 32;

export const sealCredentials = (
  credentials: IntegrationCredentials,
  keyring: SecretKeyring
): string => sealSecretWithKeyring(JSON.stringify(credentials), keyring);

export const openCredentials = (sealed: string, keyring: SecretKeyring): IntegrationCredentials =>
  JSON.parse(openSecretWithKeyring(sealed, keyring)) as IntegrationCredentials;

export const generateWebhookSecret = (): string =>
  randomBytes(WEBHOOK_SECRET_BYTES).toString('base64url');
