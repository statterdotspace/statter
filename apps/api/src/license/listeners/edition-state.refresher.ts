import { Injectable, Logger, OnApplicationBootstrap } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { EventEmitter2, OnEvent } from '@nestjs/event-emitter';
import { Interval } from '@nestjs/schedule';
import { resolveEdition } from '@statter/utils';
import { getSelfHostedTier } from '../../billing/helpers/get-effective-plan';
import { EntitlementTier } from '../../billing/types';
import { setConfiguredHistoryDays, setEditionState } from '../../core/lib/edition-state';
import {
  EDITION_TIER_CHANGED_EVENT,
  EditionTierChangedEvent,
} from '../events/edition-tier-changed.event';
import { LICENSE_CHANGED_EVENT } from '../events/license-changed.event';
import { fingerprintLicense, openLicenseToken, sealLicenseToken } from '../lib/license-token-codec';
import { LicenseService } from '../license.service';

const REFRESH_INTERVAL_MS = 60_000;

/**
 * The only writer of the in-process edition state. Every replica runs it, so they
 * converge within a minute of any change.
 */
@Injectable()
export class EditionStateRefresher implements OnApplicationBootstrap {
  private readonly logger = new Logger(EditionStateRefresher.name);
  /**
   * `LICENSE_KEY` is a bootstrap fallback: it is considered once per process, on
   * the first refresh. Later refreshes (interval, `LICENSE_CHANGED`) never re-seed,
   * so an admin's deactivation sticks until the next restart.
   */
  private envKeyConsidered = false;
  private lastTier: EntitlementTier | null = null;

  constructor(
    private readonly licenseService: LicenseService,
    private readonly configService: ConfigService,
    private readonly eventEmitter: EventEmitter2
  ) {}

  /** Awaited by Nest before the HTTP server listens, so the first request sees the real edition. */
  async onApplicationBootstrap(): Promise<void> {
    setConfiguredHistoryDays(this.configService.get<number | undefined>('deployment.historyDays'));
    await this.refresh();
  }

  @Interval(REFRESH_INTERVAL_MS)
  @OnEvent(LICENSE_CHANGED_EVENT)
  async refresh(): Promise<void> {
    try {
      const secretsKey = this.configService.get<string>('monitorSecrets.key');
      let row = await this.licenseService.ensureRow();

      const considerEnvKey = !this.envKeyConsidered;
      this.envKeyConsidered = true;

      if (!row.licenseToken && considerEnvKey) {
        const envKey = this.configService.get<string>('deployment.licenseKey')?.trim();
        if (envKey) {
          // Env fallback: seed the row so the validation task activates it before it counts.
          await this.licenseService.saveActivation({
            token: sealLicenseToken(envKey, secretsKey),
            fingerprint: fingerprintLicense(envKey),
            userId: null,
            activatedAt: null,
            validatedAt: null,
          });
          row = await this.licenseService.ensureRow();
        }
      }

      let token: string | null = null;
      if (row.licenseToken) {
        try {
          token = openLicenseToken(row.licenseToken, secretsKey);
        } catch {
          this.logger.error('Stored license could not be decrypted; check MONITOR_SECRETS_KEY');
        }
      }

      setEditionState(
        resolveEdition({
          token,
          lastValidatedAt: row.lastValidatedAt,
          revokedAt: row.revokedAt,
          now: new Date(),
        })
      );
      this.announceTier();
    } catch (error) {
      // Keep serving the last known edition rather than flapping on a transient DB error.
      this.logger.error(
        `Failed to refresh edition state: ${error instanceof Error ? error.message : 'unknown'}`
      );
    }
  }

  /**
   * Also fires once after the first refresh (from === to) so a restart or a swapped key
   * reconciles resources. Not awaited: listeners must not block start-up, failures are only logged.
   */
  private announceTier(): void {
    const to = getSelfHostedTier();
    const from = this.lastTier ?? to;
    const first = this.lastTier === null;
    this.lastTier = to;
    if (!first && from === to) return;

    const event: EditionTierChangedEvent = { from, to };
    this.eventEmitter.emitAsync(EDITION_TIER_CHANGED_EVENT, event).catch((error: unknown) => {
      this.logger.error(
        `Edition tier listeners failed: ${error instanceof Error ? error.message : 'unknown'}`
      );
    });
  }
}
