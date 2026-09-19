import { Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import {
  StatusPageSubscriberChannel,
  StatusPageSubscriberOrm,
  StatusPageSubscriberStatus,
} from '@statter/database';
import { Repository } from 'typeorm';

interface ListParams {
  page: number;
  perPage: number;
  channel?: StatusPageSubscriberChannel;
  status?: StatusPageSubscriberStatus;
}

@Injectable()
export class StatusPageSubscriberService {
  constructor(
    @InjectRepository(StatusPageSubscriberOrm)
    private readonly repo: Repository<StatusPageSubscriberOrm>
  ) {}

  create(params: Partial<StatusPageSubscriberOrm>) {
    return this.repo.save(params);
  }

  async updateById(id: string, params: Partial<StatusPageSubscriberOrm>) {
    await this.repo.update(id, params);
    return this.findById(id);
  }

  async deleteById(id: string) {
    await this.repo.delete(id);
  }

  findById(id: string) {
    return this.repo.findOne({ where: { id } });
  }

  findByIdAndPageId(id: string, statusPageId: string) {
    return this.repo.findOne({ where: { id, statusPageId } });
  }

  findByTarget(statusPageId: string, channel: StatusPageSubscriberChannel, target: string) {
    return this.repo.findOne({ where: { statusPageId, channel, target } });
  }

  findByConfirmationToken(token: string) {
    return this.repo.findOne({ where: { confirmationToken: token } });
  }

  findByUnsubscribeToken(token: string) {
    return this.repo.findOne({ where: { unsubscribeToken: token } });
  }

  /** Everyone who should receive an update for this page right now. */
  findConfirmedByPageId(statusPageId: string) {
    return this.repo.find({
      where: { statusPageId, status: StatusPageSubscriberStatus.CONFIRMED },
    });
  }

  countConfirmedByPageId(statusPageId: string) {
    return this.repo.count({
      where: { statusPageId, status: StatusPageSubscriberStatus.CONFIRMED },
    });
  }

  async findManyByPageId(statusPageId: string, params: ListParams) {
    const skip = (params.page - 1) * params.perPage;

    const [data, total] = await this.repo.findAndCount({
      where: {
        statusPageId,
        ...(params.channel ? { channel: params.channel } : {}),
        ...(params.status ? { status: params.status } : {}),
      },
      order: { createdAt: 'DESC' },
      skip,
      take: params.perPage,
    });

    return {
      data,
      meta: {
        page: params.page,
        perPage: params.perPage,
        total,
        totalPages: Math.max(1, Math.ceil(total / params.perPage)),
      },
    };
  }
}
