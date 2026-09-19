import { Injectable } from '@nestjs/common';
import { OnCallScheduleOrm } from '@statter/database';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';

@Injectable()
export class OnCallScheduleService {
  constructor(
    @InjectRepository(OnCallScheduleOrm)
    private readonly repo: Repository<OnCallScheduleOrm>
  ) {}

  findAllByWorkspaceId(workspaceId: string): Promise<OnCallScheduleOrm[]> {
    return this.repo.find({ where: { workspaceId }, order: { createdAt: 'ASC' } });
  }

  findByIdAndWorkspaceId(id: string, workspaceId: string) {
    return this.repo.findOne({ where: { id, workspaceId } });
  }

  findById(id: string) {
    return this.repo.findOne({ where: { id } });
  }

  create(params: Partial<OnCallScheduleOrm>) {
    return this.repo.save(params);
  }

  async updateById(id: string, params: Partial<OnCallScheduleOrm>) {
    await this.repo.update(id, params);
    return this.repo.findOneOrFail({ where: { id } });
  }

  deleteById(id: string) {
    return this.repo.delete(id);
  }
}
