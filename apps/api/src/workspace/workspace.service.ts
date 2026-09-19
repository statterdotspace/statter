import { Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { WorkspaceLimitOrm, WorkspaceMemberOrm, WorkspaceOrm } from '@statter/database';
import { Repository } from 'typeorm';

/** Numeric ceilings persisted on the workspace_limits row. */
export interface WorkspaceCeilings {
  maxMembers: number;
  maxProjects: number;
  maxMonitors: number;
}

@Injectable()
export class WorkspaceService {
  constructor(
    @InjectRepository(WorkspaceOrm)
    private readonly workspaceRepo: Repository<WorkspaceOrm>,
    @InjectRepository(WorkspaceMemberOrm)
    private readonly workspaceMemberRepo: Repository<WorkspaceMemberOrm>,
    @InjectRepository(WorkspaceLimitOrm)
    private readonly workspaceLimitRepo: Repository<WorkspaceLimitOrm>
  ) {}

  /** Creates or updates the workspace's ceilings row. */
  async upsertLimits(workspaceId: string, ceilings: WorkspaceCeilings) {
    const existing = await this.workspaceLimitRepo.findOne({ where: { workspaceId } });

    if (existing) {
      await this.workspaceLimitRepo.update(existing.id, ceilings);
      return this.workspaceLimitRepo.findOne({ where: { workspaceId } });
    }

    return this.workspaceLimitRepo.save({ workspaceId, ...ceilings });
  }

  async findById(id: string) {
    // subscription + limits are eager-loaded because entitlement checks run on
    // almost every request via WorkspaceExistsGuard, and both are one-row joins.
    return await this.workspaceRepo.findOne({
      where: { id },
      relations: { subscription: true, limits: true },
    });
  }

  async findBySlug(slug: string) {
    return await this.workspaceRepo.findOne({
      where: { slug },
      relations: { subscription: true, limits: true },
    });
  }

  async create(params: Partial<WorkspaceOrm>) {
    return await this.workspaceRepo.save(params);
  }

  async update(id: string, params: Partial<WorkspaceOrm>) {
    await this.workspaceRepo.update(id, params);
    return await this.findById(id);
  }

  async delete(id: string) {
    await this.workspaceRepo.delete(id);
  }

  async createMembership(params: Partial<WorkspaceMemberOrm>) {
    return await this.workspaceMemberRepo.save(params);
  }

  async findMembership(workspaceId: string, userId: string) {
    return await this.workspaceMemberRepo.findOne({
      where: {
        workspaceId,
        userId,
      },
    });
  }

  async countMembershipsByUserId(userId: string) {
    return await this.workspaceMemberRepo.count({ where: { userId } });
  }

  async findByUserId(userId: string) {
    return await this.workspaceRepo
      .createQueryBuilder('workspace')
      .innerJoin('workspace_members', 'member', 'member.workspace_id = workspace.id')
      .leftJoinAndSelect('workspace.subscription', 'subscription')
      .leftJoinAndSelect('workspace.limits', 'limits')
      .where('member.user_id = :userId', { userId })
      .loadRelationCountAndMap('workspace.membersCount', 'workspace.members')
      .orderBy('workspace.created_at', 'DESC')
      .getMany();
  }

  async findFirstByUserId(userId: string) {
    return await this.workspaceRepo
      .createQueryBuilder('workspace')
      .innerJoin('workspace_members', 'member', 'member.workspace_id = workspace.id')
      .where('member.user_id = :userId', { userId })
      .orderBy('workspace.created_at', 'ASC')
      .getOne();
  }
}
