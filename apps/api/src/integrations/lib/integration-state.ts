import { createHmac, randomBytes } from 'crypto';
import { safeEqual } from './timing-safe-equal';

export const STATE_TTL_MS = 10 * 60 * 1000;

export type IntegrationStatePurpose = 'manifest' | 'install' | 'oauth' | 'reauth';

export interface IntegrationStatePayload {
  connectionId: string;
  workspaceId: string;
  userId: string;
  nonce: string;
  expiresAt: number;
  purpose: IntegrationStatePurpose;
}

export type StateFailure = 'malformed' | 'signature' | 'expired' | 'replayed';

export class InvalidStateError extends Error {
  constructor(readonly reason: StateFailure) {
    super(`Invalid state: ${reason}`);
  }
}

export const newStateNonce = (): string => randomBytes(16).toString('base64url');

const sign = (body: string, key: Buffer): string =>
  createHmac('sha256', key).update(body).digest('base64url');

export const signState = (payload: IntegrationStatePayload, key: Buffer): string => {
  const body = Buffer.from(JSON.stringify(payload)).toString('base64url');
  return `${body}.${sign(body, key)}`;
};

export const verifyState = (
  state: string,
  key: Buffer,
  nowMs: number = Date.now()
): IntegrationStatePayload => {
  const [body, signature, extra] = state.split('.');
  if (!body || !signature || extra !== undefined) throw new InvalidStateError('malformed');
  if (!safeEqual(signature, sign(body, key))) throw new InvalidStateError('signature');

  let payload: IntegrationStatePayload;
  try {
    payload = JSON.parse(
      Buffer.from(body, 'base64url').toString('utf8')
    ) as IntegrationStatePayload;
  } catch {
    throw new InvalidStateError('malformed');
  }

  const isComplete = [
    payload.connectionId,
    payload.workspaceId,
    payload.userId,
    payload.nonce,
    payload.purpose,
  ].every((value) => typeof value === 'string' && value.length > 0);
  if (!isComplete || typeof payload.expiresAt !== 'number')
    throw new InvalidStateError('malformed');
  if (payload.expiresAt <= nowMs) throw new InvalidStateError('expired');

  return payload;
};
