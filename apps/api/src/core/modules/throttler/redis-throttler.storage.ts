import { Logger } from '@nestjs/common';
import { ThrottlerStorage } from '@nestjs/throttler';
import { RedisService } from '../redis/redis.service';

/**
 * Shares rate-limit counters between API instances through Redis. The default
 * in-memory storage would give every instance its own budget.
 *
 * Fails open: if Redis is unreachable, requests are let through rather than
 * turning a cache outage into an API outage.
 */
export class RedisThrottlerStorage implements ThrottlerStorage {
  private readonly logger = new Logger(RedisThrottlerStorage.name);

  constructor(private readonly redisService: RedisService) {}

  async increment(
    key: string,
    ttl: number,
    limit: number,
    _blockDuration: number,
    throttlerName: string
  ) {
    const redisKey = `throttler:${throttlerName}:${key}`;

    try {
      const totalHits = await this.redisService.increment(redisKey, ttl);
      const remainingMs = await this.redisService.ttl(redisKey);
      const timeToExpire = Math.ceil((remainingMs > 0 ? remainingMs : ttl) / 1000);
      const isBlocked = totalHits > limit;

      return {
        totalHits,
        timeToExpire,
        isBlocked,
        timeToBlockExpire: isBlocked ? timeToExpire : 0,
      };
    } catch (error) {
      this.logger.error(`Rate-limit storage unavailable, allowing request: ${String(error)}`);

      return { totalHits: 0, timeToExpire: 0, isBlocked: false, timeToBlockExpire: 0 };
    }
  }
}
