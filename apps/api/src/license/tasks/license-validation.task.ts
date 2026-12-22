import { Injectable, Logger, OnApplicationBootstrap, OnModuleDestroy } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { EventEmitter2 } from '@nestjs/event-emitter';
import { Cron, Interval } from '@nestjs/schedule';
import { verifyLicense } from '@statter/utils';
import { createHash } from 'crypto';
import { getEditionState } from '../../core/lib/edition-state';
import { LICENSE_CHANGED_EVENT } from '../events/license-changed.event';
import { LicenseServerClient, LicenseServerError } from '../lib/license-server.client';
import { fingerprintLicense, openLicenseToken, sealLicenseToken } from '../lib/license-token-codec';
import { LicenseService } from '../license.service';

const STARTUP_DELAY_MS = 30_000;
const MAX_JITTER_MS = 3 * 60 * 60 * 1000;
const RECOVERY_INTERVAL_MS = 60 * 60 * 1000;
const RECOVERY_MAX_JITTER_MS = 10 * 60 * 1000;

/** Stable per-instance offset so a fleet of instances does not hit the license server at once. */
export const licenseJitterMs = (instanceId: string): number =>
  createHash('sha256').update(instanceId).digest().readUInt32BE(0) % MAX_JITTER_MS;

/** Several replicas may run it; every step is an idempotent write of the same outcome. */
@Injectable()
export class LicenseValidationTask implements OnApplicationBootstrap, OnModuleDestroy {
  private readonly logger = new Logger(LicenseValidationTask.name);
  private timers = new Set<NodeJS.Timeout>();
  private recoveryTimer: NodeJS.Timeout | null = null;

  constructor(
    private readonly licenseService: LicenseService,
    private readonly client: LicenseServerClient,
    private readonly configService: ConfigService,
    private readonly eventEmitter: EventEmitter2
  ) {}

  onApplicationBootstrap(): void {
    this.schedule(STARTUP_DELAY_MS);
  }

  onModuleDestroy(): void {
    this.timers.forEach((timer) => clearTimeout(timer));
    this.timers.clear();
    this.recoveryTimer = null;
  }

  @Cron('0 2 * * *')
  async handleDaily(): Promise<void> {
    const row = await this.licenseService.getRow();
    if (!row?.licenseToken) return;
    this.schedule(licenseJitterMs(row.instanceId));
  }

  /**
   * Faster recovery: a renewed license is picked up within the hour instead of the
   * next night. Only runs when the license is lapsed (token expired locally, or the
   * edition is `expired` / `offline_expired`); active, revoked and empty rows are
   * left to the daily run. A pending recovery timer suppresses a second one, so
   * attempts never pile up (the server allows 10 validations/hour per IP).
   */
  @Interval(RECOVERY_INTERVAL_MS)
  async handleHourlyRecovery(): Promise<void> {
    if (this.recoveryTimer) return;
    try {
      const row = await this.licenseService.getRow();
      if (!row?.licenseToken || row.revokedAt || !this.isLapsed(row.licenseToken)) return;

      const delay = licenseJitterMs(row.instanceId) % RECOVERY_MAX_JITTER_MS;
      this.recoveryTimer = this.schedule(delay, () => (this.recoveryTimer = null));
    } catch (error) {
      this.logger.warn(
        `License recovery check failed: ${error instanceof Error ? error.message : 'unknown'}`
      );
    }
  }

  private isLapsed(sealedToken: string): boolean {
    const { state } = getEditionState();
    if (state === 'expired' || state === 'offline_expired') return true;

    try {
      const token = openLicenseToken(sealedToken, this.configService.get<string>('monitorSecrets.key'));
      return verifyLicense(token, new Date()).status === 'expired';
    } catch {
      return false;
    }
  }

  async run(): Promise<string | null> {
    let outcome: string | null = null;
    try {
      outcome = await this.validate();
    } catch {
      outcome = 'unknown';
      await this.licenseService.markValidationFailed(outcome).catch(() => undefined);
    }
    await this.eventEmitter.emitAsync(LICENSE_CHANGED_EVENT);
    return outcome;
  }

  private schedule(delayMs: number, onFire?: () => void): NodeJS.Timeout {
    const timer = setTimeout(() => {
      this.timers.delete(timer);
      onFire?.();
      this.run().catch(() => undefined);
    }, delayMs);
    timer.unref();
    this.timers.add(timer);
    return timer;
  }

  private async validate(): Promise<string | null> {
    const row = await this.licenseService.getRow();
    if (!row?.licenseToken) return null;

    const secretsKey = this.configService.get<string>('monitorSecrets.key');
    let token: string;
    try {
      token = openLicenseToken(row.licenseToken, secretsKey);
    } catch {
      await this.licenseService.markValidationFailed('decrypt');
      return 'decrypt';
    }

    const local = verifyLicense(token, new Date());
    if (local.status === 'invalid') {
      await this.licenseService.markValidationFailed('invalid');
      return 'invalid';
    }

    // A license seeded from LICENSE_KEY has never been activated on the server.
    let action: 'validate' | 'activate' = row.activatedAt ? 'validate' : 'activate';
    const now = new Date();
    const request = { licenseKey: token, instanceId: row.instanceId };

    try {
      let attestation;
      try {
        attestation = await this.client.call(action, request, local.payload.lid);
      } catch (error) {
        // The server has no active record for this instance (e.g. it was freed there):
        // activation is idempotent, so try it once before counting a failure.
        if (action !== 'validate' || !(error instanceof LicenseServerError)) throw error;
        if (error.code !== 'unknown') throw error;
        action = 'activate';
        attestation = await this.client.call(action, request, local.payload.lid);
      }

      if (attestation.renewedToken) {
        const renewed = verifyLicense(attestation.renewedToken, now);
        if (renewed.status !== 'invalid' && renewed.payload.lid === local.payload.lid) {
          await this.licenseService.replaceToken(
            sealLicenseToken(attestation.renewedToken, secretsKey),
            fingerprintLicense(attestation.renewedToken)
          );
        }
      }

      if (action === 'activate') {
        await this.licenseService.saveActivation({
          token: attestation.renewedToken
            ? sealLicenseToken(attestation.renewedToken, secretsKey)
            : row.licenseToken,
          fingerprint: fingerprintLicense(attestation.renewedToken ?? token),
          userId: row.activatedByUserId,
          activatedAt: now,
          validatedAt: now,
        });
      } else {
        await this.licenseService.markValidated(now);
      }
      return null;
    } catch (error) {
      const code = error instanceof LicenseServerError ? error.code : 'unknown';
      if (code === 'revoked') {
        await this.licenseService.markRevoked(now);
        this.logger.warn(`License ${row.licenseFingerprint ?? ''} was revoked`);
      } else {
        await this.licenseService.markValidationFailed(code);
        this.logger.warn(`License validation failed: ${code}`);
      }
      return code;
    }
  }
}
