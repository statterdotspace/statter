import { HttpException, HttpStatus, Injectable } from '@nestjs/common';
import { createHash, randomInt } from 'crypto';
import { RedisService } from '../../core/modules/redis/redis.service';
import { VerificationCheck, VerificationType } from '../constants/verification.constants';

const DISPLAY_INDEX_KEY = 'verification:display-index';

@Injectable()
export class VerificationCodeService {
  static readonly OTP_LENGTH = 6;
  static readonly OTP_TTL_MS = 5 * 60 * 1000;
  static readonly OTP_MAX_ATTEMPTS = 5;
  static readonly OTP_COOLDOWN_MS: Partial<Record<VerificationType, number>> = {
    [VerificationType.LICENSE_CHANGE]: 60 * 1000,
  };

  constructor(private readonly redisService: RedisService) {}

  async create(
    identifier: string,
    type: VerificationType = VerificationType.EMAIL,
    options: { showToOwner?: boolean } = {}
  ): Promise<string> {
    const cooldownMs = VerificationCodeService.OTP_COOLDOWN_MS[type];
    if (
      cooldownMs &&
      !(await this.redisService.setIfAbsent(this.getCooldownKey(identifier, type), '1', cooldownMs))
    ) {
      throw new HttpException(
        'A code was sent recently, please wait before requesting another',
        HttpStatus.TOO_MANY_REQUESTS
      );
    }

    const { code, hash } = this.generateCode();

    await this.redisService.del(this.getAttemptsKey(identifier, type));
    await this.redisService.set(
      this.getOtpKey(identifier, type),
      hash,
      VerificationCodeService.OTP_TTL_MS
    );

    if (type === VerificationType.EMAIL) {
      if (options.showToOwner) await this.storeDisplayCode(identifier, code);
      else await this.removeDisplayCode(identifier);
    }

    return code;
  }

  async listDisplayCodes(): Promise<{ email: string; code: string; expiresAt: Date }[]> {
    const emails = await this.redisService.getSetMembers(DISPLAY_INDEX_KEY);
    const now = Date.now();
    const entries: { email: string; code: string; expiresAt: Date }[] = [];

    for (const email of emails) {
      const key = this.getDisplayKey(email);
      const code = await this.redisService.get(key);
      const ttl = await this.redisService.ttl(key);
      if (!code || ttl <= 0) {
        await this.redisService.removeFromSet(DISPLAY_INDEX_KEY, email);
        continue;
      }
      entries.push({ email, code, expiresAt: new Date(now + ttl) });
    }

    return entries.sort((a, b) => a.expiresAt.getTime() - b.expiresAt.getTime());
  }

  private async storeDisplayCode(identifier: string, code: string): Promise<void> {
    const email = identifier.toLowerCase();
    await this.redisService.set(
      this.getDisplayKey(email),
      code,
      VerificationCodeService.OTP_TTL_MS
    );
    await this.redisService.addToSet(DISPLAY_INDEX_KEY, email);
  }

  private async removeDisplayCode(identifier: string): Promise<void> {
    const email = identifier.toLowerCase();
    await this.redisService.del(this.getDisplayKey(email));
    await this.redisService.removeFromSet(DISPLAY_INDEX_KEY, email);
  }

  private async dropCode(identifier: string, type: VerificationType): Promise<void> {
    await this.redisService.del(this.getOtpKey(identifier, type));
    if (type === VerificationType.EMAIL) await this.removeDisplayCode(identifier);
  }

  async verify(
    identifier: string,
    code: string,
    type: VerificationType
  ): Promise<VerificationCheck> {
    const key = this.getOtpKey(identifier, type);
    const attemptsKey = this.getAttemptsKey(identifier, type);

    const hash = await this.redisService.get(key);
    if (!hash || typeof hash !== 'string') {
      return VerificationCheck.OTP_NOT_FOUND;
    }

    const attempts = await this.redisService.increment(
      attemptsKey,
      VerificationCodeService.OTP_TTL_MS
    );
    if (attempts > VerificationCodeService.OTP_MAX_ATTEMPTS) {
      await this.dropCode(identifier, type);
      return VerificationCheck.OTP_NOT_FOUND;
    }

    const expectedHash = createHash('sha256').update(code.toString()).digest('hex');

    if (hash !== expectedHash) {
      if (attempts >= VerificationCodeService.OTP_MAX_ATTEMPTS)
        await this.dropCode(identifier, type);
      return VerificationCheck.OTP_INVALID;
    }

    // GETDEL: of two concurrent correct submissions only one receives the hash.
    const consumed = await this.redisService.take(key);
    if (consumed !== expectedHash) {
      return VerificationCheck.OTP_NOT_FOUND;
    }

    await this.redisService.del(attemptsKey);
    if (type === VerificationType.EMAIL) await this.removeDisplayCode(identifier);
    return VerificationCheck.VERIFIED;
  }

  private getOtpKey(identifier: string, type: VerificationType): string {
    return `otp:${identifier.toLowerCase()}:${type}`;
  }

  private getDisplayKey(identifier: string): string {
    return `verification:display:${VerificationType.EMAIL}:${identifier.toLowerCase()}`;
  }

  private getAttemptsKey(identifier: string, type: VerificationType): string {
    return `otp-attempts:${identifier.toLowerCase()}:${type}`;
  }

  private getCooldownKey(identifier: string, type: VerificationType): string {
    return `otp-cooldown:${identifier.toLowerCase()}:${type}`;
  }

  private generateCode(): { code: string; hash: string } {
    const code = randomInt(0, 10 ** VerificationCodeService.OTP_LENGTH)
      .toString()
      .padStart(VerificationCodeService.OTP_LENGTH, '0');
    const hash = createHash('sha256').update(code).digest('hex');

    return { code, hash };
  }
}
