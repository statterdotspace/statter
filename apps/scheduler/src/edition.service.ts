import { Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { InstanceLicenseOrm } from '@statter/database';
import { EditionState, resolveEdition } from '@statter/utils';
import { Repository } from 'typeorm';
import { decryptLicenseToken } from './lib/decrypt-license-token';

/** Reads the license row and verifies it locally; never calls the license server. */
@Injectable()
export class EditionService {
  constructor(
    @InjectRepository(InstanceLicenseOrm)
    private readonly repo: Repository<InstanceLicenseOrm>
  ) {}

  async resolve(now = new Date()): Promise<EditionState & { activated: boolean }> {
    const row = await this.repo.findOne({ where: { id: 1 } });
    const stored = row?.licenseToken ?? null;
    const token = decryptLicenseToken(stored);

    // A token is stored but did not open (wrong key, unknown format): that is a
    // lost license, never "no license" — otherwise a misconfigured key would
    // look like a manual deactivation and let the scheduler prune rollups.
    if (stored?.trim() && !token) {
      return {
        edition: 'community',
        state: 'invalid',
        features: [],
        expiresAt: null,
        graceEndsAt: null,
        activated: true,
      };
    }

    return {
      ...resolveEdition({
        token,
        lastValidatedAt: row?.lastValidatedAt ?? null,
        revokedAt: row?.revokedAt ?? null,
        now,
      }),
      // A license was ever activated: `invalid` then means a lost license, not "none".
      activated: Boolean(row?.licenseToken || row?.activatedAt),
    };
  }
}
