import { createCipheriv, createDecipheriv, randomBytes } from 'crypto';

const SEALED_PREFIX = 'enc:v1:';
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

export const isSealedSecret = (value: unknown): value is string =>
  typeof value === 'string' && value.startsWith(SEALED_PREFIX);

export const sealSecret = (plaintext: string, base64Key: string | undefined): string => {
  const key = parseKey(base64Key);
  const iv = randomBytes(IV_BYTES);
  const cipher = createCipheriv(ALGORITHM, key, iv);
  const ciphertext = Buffer.concat([cipher.update(plaintext, 'utf8'), cipher.final()]);
  const tag = cipher.getAuthTag();

  return `${SEALED_PREFIX}${iv.toString('base64')}:${tag.toString('base64')}:${ciphertext.toString('base64')}`;
};

export const openSecret = (sealed: string, base64Key: string | undefined): string => {
  if (!isSealedSecret(sealed)) {
    throw new Error('Value is not a sealed secret');
  }
  const key = parseKey(base64Key);
  const [iv, tag, ciphertext] = sealed.slice(SEALED_PREFIX.length).split(':');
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
