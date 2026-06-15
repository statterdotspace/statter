import { Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { SubscriptionOrm } from '@statter/database';
import { Repository } from 'typeorm';

@Injectable()
export class BillingService {
  constructor(
    @InjectRepository(SubscriptionOrm)
    private readonly subscriptionRepo: Repository<SubscriptionOrm>
  ) {}

  async findByWorkspaceId(workspaceId: string) {
    return await this.subscriptionRepo.findOne({ where: { workspaceId } });
  }

  async upsertByWorkspaceId(workspaceId: string, params: Partial<SubscriptionOrm>) {
    const existing = await this.findByWorkspaceId(workspaceId);

    if (!existing) {
      return await this.subscriptionRepo.save({ ...params, workspaceId });
    }

    await this.subscriptionRepo.update(existing.id, params);
    return await this.findByWorkspaceId(workspaceId);
  }
}
