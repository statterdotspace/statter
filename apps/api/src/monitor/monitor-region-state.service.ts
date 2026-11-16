import { Injectable } from '@nestjs/common';
import { CheckStatus, MonitorRegion, MonitorRegionStateOrm } from '@statter/database';
import { InjectRepository } from '@nestjs/typeorm';
import { In, Not, Repository } from 'typeorm';

/** The fields one check result changes on a region's row. */
export interface RegionStateWrite {
  lastStatus: CheckStatus;
  lastCheckedAt: Date;
  lastLatencyMs: number | null;
  consecutiveFailures: number;
  consecutiveSuccesses: number;
  isDown: boolean;
  firstFailureAt: Date | null;
}

@Injectable()
export class MonitorRegionStateService {
  constructor(
    @InjectRepository(MonitorRegionStateOrm)
    private readonly regionStateRepo: Repository<MonitorRegionStateOrm>
  ) {}

  findByMonitorId(monitorId: string): Promise<MonitorRegionStateOrm[]> {
    return this.regionStateRepo.find({
      where: { monitorId },
      order: { region: 'ASC' },
    });
  }

  findByMonitorIds(monitorIds: string[]): Promise<MonitorRegionStateOrm[]> {
    if (monitorIds.length === 0) return Promise.resolve([]);

    return this.regionStateRepo.find({
      where: { monitorId: In(monitorIds) },
      order: { region: 'ASC' },
    });
  }

  findOneByMonitorAndRegion(
    monitorId: string,
    region: MonitorRegion
  ): Promise<MonitorRegionStateOrm | null> {
    return this.regionStateRepo.findOne({ where: { monitorId, region } });
  }

  /**
   * Writes one region's state, creating the row the first time that region
   * reports. Upserted on the (monitor, region) key so results arriving from
   * several regions at once cannot race each other into duplicate rows.
   */
  async upsertState(
    monitorId: string,
    region: MonitorRegion,
    write: RegionStateWrite
  ): Promise<void> {
    await this.regionStateRepo.upsert(
      { monitorId, region, ...write },
      {
        conflictPaths: ['monitorId', 'region'],
        skipUpdateIfNoValuesChanged: false,
      }
    );
  }

  /** Forgets the regions a monitor no longer watches. */
  async deleteRegionsNotIn(monitorId: string, regions: MonitorRegion[]): Promise<void> {
    if (regions.length === 0) {
      await this.regionStateRepo.delete({ monitorId });
      return;
    }

    await this.regionStateRepo.delete({ monitorId, region: Not(In(regions)) });
  }
}
