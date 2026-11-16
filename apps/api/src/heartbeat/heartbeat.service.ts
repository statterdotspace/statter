import { Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { MonitorOrm, MonitorStatus, MonitorType } from '@statter/database';
import { IsNull, Repository } from 'typeorm';

/**
 * Thin data access for heartbeat monitors. All decision-making (whether a ping
 * recovers an incident, whether a monitor is overdue) lives in the controller
 * and the overdue runner, which reuse the CheckModule pipeline.
 */
@Injectable()
export class HeartbeatService {
  constructor(
    @InjectRepository(MonitorOrm)
    private readonly monitorRepo: Repository<MonitorOrm>
  ) {}

  /** Resolve an inbound ping's token to its heartbeat monitor. */
  findByPingToken(token: string): Promise<MonitorOrm | null> {
    return this.monitorRepo.findOne({
      where: { pingToken: token, type: MonitorType.HEARTBEAT },
    });
  }

  /** Resolve a heartbeat monitor by id within a workspace (API-key path). */
  findHeartbeatByIdAndWorkspaceId(id: string, workspaceId: string): Promise<MonitorOrm | null> {
    return this.monitorRepo.findOne({
      where: { id, workspaceId, type: MonitorType.HEARTBEAT },
    });
  }

  /** Record the moment of the latest successful ping. */
  async touchLastPingAt(monitorId: string, at: Date): Promise<void> {
    await this.monitorRepo.update(monitorId, { lastPingAt: at });
  }

  /**
   * Active heartbeat monitors that currently have no open incident — the only
   * ones the overdue detector needs to weigh. Paused/disabled monitors and ones
   * already in an incident are left out, so a single down check opens exactly
   * one incident per outage.
   */
  findOverdueCandidates(limit: number): Promise<MonitorOrm[]> {
    return this.monitorRepo.find({
      where: {
        type: MonitorType.HEARTBEAT,
        status: MonitorStatus.ACTIVE,
        activeIncidentId: IsNull(),
      },
      order: { lastPingAt: { direction: 'ASC', nulls: 'FIRST' } },
      take: limit,
    });
  }
}
