import { Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { InstanceSettingsOrm } from '@statter/database';
import { Repository } from 'typeorm';

const SINGLETON_ID = 1;

export type SecretColumn =
  | 'mailSmtpPasswordEnc'
  | 'mailResendApiKeyEnc'
  | 'oauthGoogleClientSecretEnc'
  | 'oauthGithubClientSecretEnc';

/** Columns a caller may write; `id` and the timestamps are managed here. */
export type InstanceSettingsPatch = Partial<
  Omit<
    InstanceSettingsOrm,
    'id' | 'updatedByUser' | 'updatedByUserId' | 'createdAt' | 'updatedAt'
  >
>;

@Injectable()
export class InstanceSettingsService {
  constructor(
    @InjectRepository(InstanceSettingsOrm)
    private readonly repo: Repository<InstanceSettingsOrm>
  ) {}

  getRow() {
    return this.repo.findOne({ where: { id: SINGLETON_ID } });
  }

  /** Creates the singleton row on first use; concurrent replicas converge on one row. */
  async ensureRow(): Promise<InstanceSettingsOrm> {
    const existing = await this.getRow();
    if (existing) return existing;

    await this.repo
      .createQueryBuilder()
      .insert()
      .values({ id: SINGLETON_ID })
      .orIgnore()
      .execute();

    return (await this.getRow()) as InstanceSettingsOrm;
  }

  /**
   * Writes `sealed` only while the column still holds `expected`, so a re-seal at start-up never
   * overwrites a value an administrator saved in the meantime. True when it applied.
   */
  async resealIfUnchanged(
    column: SecretColumn,
    expected: string,
    sealed: string
  ): Promise<boolean> {
    const result = await this.repo.update({ id: SINGLETON_ID, [column]: expected }, {
      [column]: sealed,
    });
    return (result.affected ?? 0) > 0;
  }

  async update(patch: InstanceSettingsPatch, userId: string | null): Promise<void> {
    await this.repo.update(SINGLETON_ID, { ...patch, updatedByUserId: userId });
  }
}
