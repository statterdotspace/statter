import { Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { InstanceLicenseOrm } from '@statter/database';
import { randomUUID } from 'crypto';
import { Repository } from 'typeorm';

const SINGLETON_ID = 1;

export interface SaveActivationParams {
  /** Already sealed for storage. */
  token: string;
  fingerprint: string;
  userId: string | null;
  activatedAt: Date | null;
  validatedAt: Date | null;
}

@Injectable()
export class LicenseService {
  constructor(
    @InjectRepository(InstanceLicenseOrm)
    private readonly repo: Repository<InstanceLicenseOrm>
  ) {}

  getRow() {
    return this.repo.findOne({ where: { id: SINGLETON_ID } });
  }

  /** Creates the singleton row on first use; concurrent replicas converge on one row. */
  async ensureRow(): Promise<InstanceLicenseOrm> {
    const existing = await this.getRow();
    if (existing) return existing;

    await this.repo
      .createQueryBuilder()
      .insert()
      .values({ id: SINGLETON_ID, instanceId: randomUUID() })
      .orIgnore()
      .execute();

    return (await this.getRow()) as InstanceLicenseOrm;
  }

  async saveActivation(params: SaveActivationParams): Promise<void> {
    await this.repo.update(SINGLETON_ID, {
      licenseToken: params.token,
      licenseFingerprint: params.fingerprint,
      activatedAt: params.activatedAt,
      activatedByUserId: params.userId,
      lastValidatedAt: params.validatedAt,
      lastValidationError: null,
      revokedAt: null,
    });
  }

  async replaceToken(token: string, fingerprint: string): Promise<void> {
    await this.repo.update(SINGLETON_ID, { licenseToken: token, licenseFingerprint: fingerprint });
  }

  async markValidated(at: Date): Promise<void> {
    await this.repo.update(SINGLETON_ID, {
      lastValidatedAt: at,
      lastValidationError: null,
      revokedAt: null,
    });
  }

  async markValidationFailed(code: string): Promise<void> {
    await this.repo.update(SINGLETON_ID, { lastValidationError: code });
  }

  async markRevoked(at: Date): Promise<void> {
    await this.repo.update(SINGLETON_ID, { revokedAt: at, lastValidationError: 'revoked' });
  }

  /** Forgets the license but keeps the instance id, so re-activation counts as the same instance. */
  async clear(): Promise<void> {
    await this.repo.update(SINGLETON_ID, {
      licenseToken: null,
      licenseFingerprint: null,
      activatedAt: null,
      activatedByUserId: null,
      lastValidatedAt: null,
      lastValidationError: null,
      revokedAt: null,
    });
  }
}
