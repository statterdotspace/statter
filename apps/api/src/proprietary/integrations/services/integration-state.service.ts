// SPDX-License-Identifier: LicenseRef-Statter-Proprietary
import { parseKeyring } from '@statter/utils';
import { Injectable } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { createHmac } from 'crypto';
import { RedisService } from '../../../core/modules/redis/redis.service';
import {
  IntegrationStatePayload,
  newStateNonce,
  signState,
  STATE_TTL_MS,
  verifyState,
} from '../lib/integration-state';

const STATE_KEY_CONTEXT = 'integration-state:v1';

const nonceKey = (nonce: string): string => `integration:state:${nonce}`;

@Injectable()
export class IntegrationStateService {
  constructor(
    private readonly redisService: RedisService,
    private readonly configService: ConfigService
  ) {}

  async issue(
    params: Omit<IntegrationStatePayload, 'nonce' | 'expiresAt'>,
    data = '1'
  ): Promise<string> {
    const nonce = newStateNonce();
    await this.redisService.set(nonceKey(nonce), data, STATE_TTL_MS);

    return signState({ ...params, nonce, expiresAt: Date.now() + STATE_TTL_MS }, this.getKey());
  }

  async consume(state: string): Promise<(IntegrationStatePayload & { data: string }) | null> {
    const payload = verifyState(state, this.getKey());
    if (!payload) return null;

    const data = await this.redisService.take(nonceKey(payload.nonce));
    if (data === null) return null;

    return { ...payload, data };
  }

  private getKey(): Buffer {
    const keyring = parseKeyring(this.configService.get<string>('integrations.secretsKeys'));
    const active = keyring.keys.get(keyring.activeKeyId) as Buffer;
    return createHmac('sha256', active).update(STATE_KEY_CONTEXT).digest();
  }
}
