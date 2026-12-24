import {
  validateSecrets,
  checkBase64Key,
  isPlaceholderSecret,
  type SecretRule,
} from '@statter/config';
import { isSelfHosted } from '@statter/utils';
import { checkTrustProxyHops } from './trust-proxy-hops';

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

// Scheme and host, and a password that is no placeholder. The messages never quote the URL: it
// holds the password. Length policy is the operator's (the installer generates 48 hex).
const checkConnectionUrl =
  (schemes: string[], passwordRequired: boolean) =>
  (value: string): string | null => {
    let url: URL;
    try {
      url = new URL(value);
    } catch {
      return 'is not a valid URL';
    }
    const scheme = url.protocol.replace(/:$/, '');
    if (!schemes.includes(scheme)) return `must start with ${schemes.map((s) => `${s}://`).join(' or ')}`;
    if (!url.hostname) return 'has no host';
    let password: string;
    try {
      password = decodeURIComponent(url.password);
    } catch {
      return 'has a password with a broken %-escape';
    }
    if (!password) return passwordRequired ? 'has no password' : null;
    if (isPlaceholderSecret(password)) return 'has a placeholder password';
    return null;
  };

export const apiSecretRules = (env: NodeJS.ProcessEnv): SecretRule[] => [
  { name: 'JWT_SECRET', value: env['JWT_SECRET'], minLength: MIN_SECRET_LENGTH },
  { name: 'INTERNAL_API_KEY', value: env['INTERNAL_API_KEY'], minLength: MIN_SECRET_LENGTH },
  {
    name: 'DATABASE_URL',
    value: env['DATABASE_URL'],
    validate: checkConnectionUrl(['postgres', 'postgresql'], true),
  },
  // Redis without a password is valid (trusted network); a password that is set must not be a placeholder.
  {
    name: 'REDIS_URL',
    value: env['REDIS_URL'],
    optional: true,
    validate: checkConnectionUrl(['redis', 'rediss'], false),
  },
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
  // Not a secret, but `statter config set` vets it here too: a wrong count misreads client IPs.
  {
    name: 'TRUST_PROXY_HOPS',
    value: env['TRUST_PROXY_HOPS'],
    optional: true,
    validate: checkTrustProxyHops,
  },
];

/** Names every offending variable in one error, never its value. */
export const validateEnvironment = (env: NodeJS.ProcessEnv = process.env): void => {
  if (!isSelfHosted()) return;
  validateSecrets(apiSecretRules(env));
};
