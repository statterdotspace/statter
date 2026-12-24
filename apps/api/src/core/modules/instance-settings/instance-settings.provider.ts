import { Injectable, Logger, OnApplicationBootstrap } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { EventEmitter2 } from '@nestjs/event-emitter';
import { Interval } from '@nestjs/schedule';
import type { InstanceSettingsOrm } from '@statter/database';
import {
  INSTANCE_SETTINGS_CHANGED_EVENT,
  type InstanceSettingsChangedEvent,
} from './events/instance-settings-changed.event';
import { InstanceSettingsService, type SecretColumn } from './instance-settings.service';
import type { InstanceSettingsSnapshot } from './instance-settings.types';
import { settingsFromConfig } from './lib/settings-from-config';
import { getSettingsKeyring, resealPatch } from './lib/settings-secrets';
import {
  defaultSettings,
  fingerprintSnapshot,
  snapshotFromRow,
  unreadableSecrets,
} from './lib/settings-snapshot';

const REFRESH_INTERVAL_MS = 30_000;

/** Error code only: messages can carry connection strings or key material. */
const errorCode = (error: unknown): string => {
  const code = (error as { code?: unknown } | null)?.code;
  if (typeof code === 'string') return code;
  return error instanceof Error ? error.name : 'unknown';
};

/**
 * In-process holder of the instance settings. Consumers are synchronous (strategies, guards,
 * transports), so they read `snapshot()`; the provider keeps it fresh. Cloud never touches the
 * database and uses the `.env`. Self-hosted starts from safe defaults (mail off, sign-up closed,
 * no OAuth) and switches to the `instance_settings` row once it is loaded, so a database or key
 * problem degrades to those defaults instead of breaking start-up. Every replica runs it and converges within the refresh interval.
 */
@Injectable()
export class InstanceSettingsProvider implements OnApplicationBootstrap {
  private readonly logger = new Logger(InstanceSettingsProvider.name);
  private readonly selfHosted: boolean;
  private current: InstanceSettingsSnapshot;
  private fingerprint: string;
  private lastUnreadable = '';

  constructor(
    private readonly service: InstanceSettingsService,
    private readonly configService: ConfigService,
    private readonly eventEmitter: EventEmitter2
  ) {
    this.selfHosted = configService.get<string>('deployment.mode') === 'self-hosted';
    this.current = this.selfHosted ? defaultSettings() : settingsFromConfig(configService);
    this.fingerprint = fingerprintSnapshot(this.current);
  }

  /** Always defined and synchronous; defaults (self-hosted) or `.env` (cloud) until the row is loaded. */
  snapshot(): InstanceSettingsSnapshot {
    return this.current;
  }

  /** Awaited by Nest before the HTTP server listens, so the first request sees the stored settings. */
  async onApplicationBootstrap(): Promise<void> {
    if (!this.selfHosted) return;

    try {
      const row = await this.reseal(await this.service.ensureRow());
      this.apply(row);
    } catch (error) {
      this.logger.error(`Failed to load instance settings: ${errorCode(error)}`);
    }
  }

  @Interval(REFRESH_INTERVAL_MS)
  async refresh(): Promise<void> {
    if (!this.selfHosted) return;

    try {
      this.apply(await this.service.ensureRow());
    } catch (error) {
      // Keep serving the last known settings rather than flapping on a transient DB error.
      this.logger.error(`Failed to refresh instance settings: ${errorCode(error)}`);
    }
  }

  /** Moves secrets sealed with a retired key onto the active one. */
  private async reseal(row: InstanceSettingsOrm): Promise<InstanceSettingsOrm> {
    const patch = resealPatch(row, getSettingsKeyring(this.configService));
    const columns = Object.keys(patch) as SecretColumn[];
    if (columns.length === 0) return row;

    // Each write is conditional on the sealed value we read, so a concurrent admin edit wins.
    let applied = 0;
    for (const column of columns) {
      const done = await this.service.resealIfUnchanged(
        column,
        row[column] as string,
        patch[column] as string
      );
      if (done) applied++;
    }
    if (applied > 0) this.logger.log(`Re-sealed ${applied} instance secret(s) with the active key`);

    // Something changed under us: continue from what is stored now, not from our stale copy.
    return applied === columns.length ? { ...row, ...patch } : ((await this.service.getRow()) ?? row);
  }

  private apply(row: InstanceSettingsOrm): void {
    const next = snapshotFromRow(row, getSettingsKeyring(this.configService));
    this.warnUnreadable(next);

    const fingerprint = fingerprintSnapshot(next);
    const changed = fingerprint !== this.fingerprint;
    this.current = next;
    this.fingerprint = fingerprint;
    if (changed) this.announce(fingerprint);
  }

  /** Logged when the set of unreadable secrets changes, not on every refresh. */
  private warnUnreadable(snapshot: InstanceSettingsSnapshot): void {
    const names = unreadableSecrets(snapshot).join(', ');
    if (names === this.lastUnreadable) return;
    this.lastUnreadable = names;
    if (names) {
      this.logger.error(
        `Stored secrets cannot be decrypted (${names}); check INTEGRATION_SECRETS_KEYS. Treated as unset`
      );
    }
  }

  /** Not awaited: listeners must not block the refresh, failures are only logged. */
  private announce(fingerprint: string): void {
    const event: InstanceSettingsChangedEvent = { fingerprint };
    this.eventEmitter.emitAsync(INSTANCE_SETTINGS_CHANGED_EVENT, event).catch((error: unknown) => {
      this.logger.error(`Instance settings listeners failed: ${errorCode(error)}`);
    });
  }
}
