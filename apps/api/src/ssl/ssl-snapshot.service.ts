import { Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { SslSnapshotOrm } from '@statter/database';
import { Repository } from 'typeorm';

@Injectable()
export class SslSnapshotService {
  constructor(
    @InjectRepository(SslSnapshotOrm)
    private readonly repo: Repository<SslSnapshotOrm>
  ) {}

  findByMonitorId(monitorId: string) {
    return this.repo.findOne({ where: { monitorId } });
  }

  /**
   * One row per monitor: the daily check overwrites the previous inspection
   * rather than accumulating history nobody reads.
   */
  async upsertByMonitorId(
    monitorId: string,
    params: Partial<SslSnapshotOrm>
  ): Promise<SslSnapshotOrm> {
    const existing = await this.findByMonitorId(monitorId);

    if (existing) {
      await this.repo.update(existing.id, params);
      return this.repo.findOneOrFail({ where: { id: existing.id } });
    }

    return this.repo.save({ ...params, monitorId });
  }

  setLastWarnedThreshold(id: string, days: number | null) {
    return this.repo.update(id, { lastWarnedThresholdDays: days });
  }

  /**
   * Every certificate in the workspace with days remaining, soonest first —
   * the watchlist that turns the TLS section of a questionnaire into a
   * screenshot.
   */
  findWatchlistByWorkspaceId(workspaceId: string): Promise<SslSnapshotOrm[]> {
    return this.repo
      .createQueryBuilder('snapshot')
      .innerJoinAndSelect('snapshot.monitor', 'monitor')
      .where('monitor.workspaceId = :workspaceId', { workspaceId })
      .orderBy('snapshot.expiresAt', 'ASC', 'NULLS LAST')
      .getMany();
  }
}
