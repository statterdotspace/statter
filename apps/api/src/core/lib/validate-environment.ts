import { validateSecrets, checkBase64Key, type SecretRule } from '@statter/config';
import { isSelfHosted } from '@statter/utils';

const MIN_SECRET_LENGTH = 32;
const KEY_BYTES = 32;

const checkKeyring = (value: string): string | null => {
  for (const entry of value.split(',')) {
    const [keyId, base64Key, ...rest] = entry.trim().split(':');
    if (!keyId || !base64Key || rest.length > 0) {
      return 'must be "kid:base64key" entries, comma-separated';
    }
    const problem = checkBase64Key(base64Key, KEY_BYTES);
    if (problem) return `key ${problem}`;
  }
  return null;
};

export const apiSecretRules = (env: NodeJS.ProcessEnv): SecretRule[] => [
  { name: 'JWT_SECRET', value: env['JWT_SECRET'], minLength: MIN_SECRET_LENGTH },
  { name: 'INTERNAL_API_KEY', value: env['INTERNAL_API_KEY'], minLength: MIN_SECRET_LENGTH },
  // Presence and placeholders only: length policy is the operator's (the init script makes 48 hex).
  { name: 'DB_PASSWORD', value: env['DB_PASSWORD'] },
  // Redis without a password is valid (local dev, trusted network); a password that is set must not be a placeholder.
  { name: 'REDIS_PASSWORD', value: env['REDIS_PASSWORD'], optional: true },
  {
    name: 'MONITOR_SECRETS_KEY',
    value: env['MONITOR_SECRETS_KEY'],
    validate: (value) => checkBase64Key(value, KEY_BYTES),
  },
  {
    name: 'INTEGRATION_SECRETS_KEYS',
    value: env['INTEGRATION_SECRETS_KEYS'],
    validate: checkKeyring,
  },
];

/** Names every offending variable in one error, never its value. */
export const validateEnvironment = (env: NodeJS.ProcessEnv = process.env): void => {
  if (!isSelfHosted()) return;
  validateSecrets(apiSecretRules(env));
};
