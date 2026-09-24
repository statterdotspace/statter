import { Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { MonitorOrm, ProjectMemberMonitorOrm, ProjectMemberOrm } from '@statter/database';
import { In, Repository } from 'typeorm';

@Injectable()
export class ProjectMemberService {
  constructor(
    @InjectRepository(ProjectMemberOrm)
    private readonly memberRepo: Repository<ProjectMemberOrm>,
    @InjectRepository(ProjectMemberMonitorOrm)
    private readonly scopeRepo: Repository<ProjectMemberMonitorOrm>,
    @InjectRepository(MonitorOrm)
    private readonly monitorRepo: Repository<MonitorOrm>
  ) {}

  findManyByProjectId(projectId: string) {
    return this.memberRepo.find({
      where: { projectId },
      relations: { user: true, monitorScopes: true },
      order: { createdAt: 'ASC' },
    });
  }

  findByIdAndProjectId(id: string, projectId: string) {
    return this.memberRepo.findOne({
      where: { id, projectId },
      relations: { user: true, monitorScopes: true },
    });
  }

  findByProjectAndUser(projectId: string, userId: string) {
    return this.memberRepo.findOne({ where: { projectId, userId } });
  }

  async findMonitorIdsInProject(projectId: string, monitorIds: string[]): Promise<string[]> {
    if (monitorIds.length === 0) return [];
    const rows = await this.monitorRepo.find({
      where: { id: In(monitorIds), projectId },
      select: { id: true },
    });
    return rows.map((row) => row.id);
  }

  async createMember(params: {
    projectId: string;
    userId: string;
    role?: ProjectMemberOrm['role'];
    monitorIds?: string[];
  }): Promise<ProjectMemberOrm> {
    const member = await this.memberRepo.save(
      this.memberRepo.create({
        projectId: params.projectId,
        userId: params.userId,
        ...(params.role ? { role: params.role } : {}),
      })
    );

    if (params.monitorIds && params.monitorIds.length > 0) {
      await this.replaceScope(member.id, params.monitorIds);
    }

    return this.findByIdAndProjectId(member.id, params.projectId) as Promise<ProjectMemberOrm>;
  }

  async updateMember(
    member: ProjectMemberOrm,
    params: { role?: ProjectMemberOrm['role']; monitorIds?: string[] }
  ): Promise<ProjectMemberOrm> {
    if (params.role) {
      await this.memberRepo.update(member.id, { role: params.role });
    }

    if (params.monitorIds !== undefined) {
      await this.replaceScope(member.id, params.monitorIds);
    }

    return this.findByIdAndProjectId(member.id, member.projectId) as Promise<ProjectMemberOrm>;
  }

  async deleteMember(id: string): Promise<void> {
    await this.memberRepo.delete(id);
  }

  /** Replace a member's monitor scope with exactly `monitorIds` (empty = all). */
  private async replaceScope(projectMemberId: string, monitorIds: string[]): Promise<void> {
    await this.scopeRepo.delete({ projectMemberId });
    if (monitorIds.length === 0) return;

    const unique = Array.from(new Set(monitorIds));
    await this.scopeRepo.insert(unique.map((monitorId) => ({ projectMemberId, monitorId })));
  }

  /**
   * empty = all, array = restricted
   */
  async resolveAccessibleMonitorIds(workspaceId: string, userId: string): Promise<string[] | null> {
    const memberships = await this.memberRepo.find({
      where: { userId, project: { workspaceId } },
      relations: { monitorScopes: true },
    });

    if (memberships.length === 0) return null;

    const accessible = new Set<string>();
    const unscopedProjectIds: string[] = [];

    for (const membership of memberships) {
      if (membership.monitorScopes.length > 0) {
        for (const scope of membership.monitorScopes) {
          accessible.add(scope.monitorId);
        }
      } else {
        unscopedProjectIds.push(membership.projectId);
      }
    }

    if (unscopedProjectIds.length > 0) {
      const monitors = await this.monitorRepo.find({
        where: { projectId: In(unscopedProjectIds) },
        select: { id: true },
      });
      for (const monitor of monitors) {
        accessible.add(monitor.id);
      }
    }

    return Array.from(accessible);
  }
}
