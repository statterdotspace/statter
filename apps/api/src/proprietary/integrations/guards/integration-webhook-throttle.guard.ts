// SPDX-License-Identifier: LicenseRef-Statter-Proprietary
import {
  CanActivate,
  ExecutionContext,
  HttpException,
  HttpStatus,
  Injectable,
} from '@nestjs/common';
import { RedisService } from '../../../core/modules/redis/redis.service';
import { RequestContext } from '../../../core/types/request-context.types';

const WEBHOOK_RATE_LIMIT = 120;
const WEBHOOK_RATE_WINDOW_MS = 60_000;

@Injectable()
export class IntegrationWebhookThrottleGuard implements CanActivate {
  constructor(private readonly redisService: RedisService) {}

  async canActivate(context: ExecutionContext): Promise<boolean> {
    const request = context.switchToHttp().getRequest<RequestContext>();

    const connectionId = String(request.params?.['connectionId'] ?? '').slice(0, 64);
    const key = `integrations:webhook-rate:${request.ip ?? 'unknown'}:${connectionId}`;
    const count = await this.redisService.increment(key, WEBHOOK_RATE_WINDOW_MS);

    if (count > WEBHOOK_RATE_LIMIT) {
      throw new HttpException('Too many requests', HttpStatus.TOO_MANY_REQUESTS);
    }

    return true;
  }
}
