import { createCipheriv, createDecipheriv, randomBytes } from 'crypto';

const SEALED_PREFIX = 'enc:v1:';
const KEYRING_PREFIX = 'enc:v2:';
const ALGORITHM = 'aes-256-gcm';
const IV_BYTES = 12;
const KEY_BYTES = 32;

const parseKey = (base64Key: string | undefined): Buffer => {
  if (!base64Key) {
    throw new Error('MONITOR_SECRETS_KEY is not set');
  }
  const key = Buffer.from(base64Key, 'base64');
  if (key.length !== KEY_BYTES) {
    throw new Error(`MONITOR_SECRETS_KEY must be ${KEY_BYTES} bytes, base64-encoded`);
  }
  return key;
};

const encrypt = (key: Buffer, plaintext: string): string => {
  const iv = randomBytes(IV_BYTES);
  const cipher = createCipheriv(ALGORITHM, key, iv);
  const ciphertext = Buffer.concat([cipher.update(plaintext, 'utf8'), cipher.final()]);

  return [iv, cipher.getAuthTag(), ciphertext].map((part) => part.toString('base64')).join(':');
};

const decrypt = (key: Buffer, payload: string): string => {
  const [iv, tag, ciphertext] = payload.split(':');
  if (!iv || !tag || ciphertext === undefined) {
    throw new Error('Malformed sealed secret');
  }
  const decipher = createDecipheriv(ALGORITHM, key, Buffer.from(iv, 'base64'));
  decipher.setAuthTag(Buffer.from(tag, 'base64'));

  return Buffer.concat([
    decipher.update(Buffer.from(ciphertext, 'base64')),
    decipher.final(),
  ]).toString('utf8');
};

export const isSealedSecret = (value: unknown): value is string =>
  typeof value === 'string' && value.startsWith(SEALED_PREFIX);

export const sealSecret = (plaintext: string, base64Key: string | undefined): string =>
  `${SEALED_PREFIX}${encrypt(parseKey(base64Key), plaintext)}`;

export const openSecret = (sealed: string, base64Key: string | undefined): string => {
  if (!isSealedSecret(sealed)) {
    throw new Error('Value is not a sealed secret');
  }
  return decrypt(parseKey(base64Key), sealed.slice(SEALED_PREFIX.length));
};

export interface SecretKeyring {
  activeKeyId: string;
  keys: ReadonlyMap<string, Buffer>;
}

export const parseKeyring = (value: string | undefined): SecretKeyring => {
  const keys = new Map<string, Buffer>();

  for (const entry of (value ?? '').split(',')) {
    const [keyId, base64Key] = entry.trim().split(':');
    keys.set(keyId, Buffer.from(base64Key, 'base64'));
  }

  const [activeKeyId] = keys.keys();
  return { activeKeyId, keys };
};

export const sealSecretWithKeyring = (plaintext: string, keyring: SecretKeyring): string => {
  const key = keyring.keys.get(keyring.activeKeyId);
  if (!key) {
    throw new Error('Secret keyring has no active key');
  }
  return `${KEYRING_PREFIX}${keyring.activeKeyId}:${encrypt(key, plaintext)}`;
};

export const openSecretWithKeyring = (sealed: string, keyring: SecretKeyring): string => {
  if (!sealed.startsWith(KEYRING_PREFIX)) {
    throw new Error('Value is not a sealed secret');
  }

  const rest = sealed.slice(KEYRING_PREFIX.length);
  const separator = rest.indexOf(':');
  const keyId = rest.slice(0, separator);
  const key = keyring.keys.get(keyId);
  if (!key) {
    throw new Error(`Secret keyring has no key "${keyId}"`);
  }
  return decrypt(key, rest.slice(separator + 1));
};
