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

  async upsertByMonitorId(
    monitorId: string,
    params: Partial<SslSnapshotOrm>
  ): Promise<SslSnapshotOrm> {
    const { raw } = await this.repo.upsert(
      { ...params, monitorId },
      { conflictPaths: ['monitorId'], returning: ['*'] }
    );

    return raw[0] as SslSnapshotOrm;
  }

  setLastWarnedThreshold(id: string, days: number | null) {
    return this.repo.update(id, { lastWarnedThresholdDays: days });
  }

  findWatchlistByWorkspaceId(workspaceId: string): Promise<SslSnapshotOrm[]> {
    return this.repo
      .createQueryBuilder('snapshot')
      .innerJoinAndSelect('snapshot.monitor', 'monitor')
      .where('monitor.workspaceId = :workspaceId', { workspaceId })
      .orderBy('snapshot.expiresAt', 'ASC', 'NULLS LAST')
      .getMany();
  }
}
