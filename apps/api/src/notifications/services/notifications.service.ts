import { Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { NotificationChannel, NotificationOrm } from '@statter/database';
import { In, Repository } from 'typeorm';

@Injectable()
export class NotificationsService {
  constructor(
    @InjectRepository(NotificationOrm)
    private readonly repo: Repository<NotificationOrm>
  ) {}

  findAllByWorkspaceId(workspaceId: string) {
    return this.repo.find({ where: { workspaceId }, order: { createdAt: 'ASC' } });
  }

  findEnabledByWorkspaceId(workspaceId: string) {
    return this.repo.find({ where: { workspaceId, enabled: true } });
  }

  /** Destinations named by a routing rule, filtered to the ones still enabled. */
  findEnabledByIds(workspaceId: string, ids: string[]): Promise<NotificationOrm[]> {
    if (ids.length === 0) return Promise.resolve([]);
    return this.repo.find({ where: { workspaceId, id: In(ids), enabled: true } });
  }

  findById(id: string) {
    return this.repo.findOne({ where: { id } });
  }

  findByIdAndWorkspaceId(id: string, workspaceId: string) {
    return this.repo.findOne({ where: { id, workspaceId } });
  }

  findByWorkspaceAndChannel(workspaceId: string, channel: NotificationChannel) {
    return this.repo.findOne({ where: { workspaceId, channel } });
  }

  create(params: Partial<NotificationOrm>) {
    return this.repo.save(params);
  }

  async update(id: string, params: Partial<NotificationOrm>) {
    await this.repo.update(id, params);
    return this.findById(id);
  }

  /**
   * Used by the Slack and Telegram connect flows, where a workspace has a
   * single connection per channel and reconnecting should replace it.
   */
  async upsert(workspaceId: string, channel: NotificationChannel, config: Record<string, unknown>) {
    const existing = await this.findByWorkspaceAndChannel(workspaceId, channel);
    if (existing) {
      return this.update(existing.id, { config, enabled: true });
    }
    return this.create({ workspaceId, channel, config, enabled: true });
  }

  delete(id: string) {
    return this.repo.delete(id);
  }
}
