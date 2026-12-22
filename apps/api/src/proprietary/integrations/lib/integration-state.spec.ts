// SPDX-License-Identifier: LicenseRef-Statter-Proprietary
import { randomBytes } from 'crypto';
import { IntegrationStatePayload, signState, STATE_TTL_MS, verifyState } from './integration-state';

const key = randomBytes(32);
const now = Date.now();
const payload: IntegrationStatePayload = {
  connectionId: 'conn-1',
  workspaceId: 'ws-1',
  userId: 'user-1',
  nonce: 'nonce-1',
  expiresAt: now + STATE_TTL_MS,
  purpose: 'manifest',
};

describe('integration state', () => {
  it('round-trips a signed payload', () => {
    expect(verifyState(signState(payload, key), key, now)).toEqual(payload);
  });

  it('rejects another key and a tampered body', () => {
    const state = signState(payload, key);
    const forged = signState({ ...payload, workspaceId: 'ws-evil' }, key).split('.')[0];

    expect(verifyState(state, randomBytes(32), now)).toBeNull();
    expect(verifyState(`${forged}.${state.split('.')[1]}`, key, now)).toBeNull();
  });

  it('rejects an expired state', () => {
    const state = signState({ ...payload, expiresAt: now - 1 }, key);

    expect(verifyState(state, key, now)).toBeNull();
  });

  it.each(['', 'abc', 'a.b.c', '.'])('rejects malformed input %p', (state) => {
    expect(verifyState(state, key, now)).toBeNull();
  });
});
