import { Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { WorkspaceMemberOrm, WorkspacePreferences } from '@statter/database';
import { Repository } from 'typeorm';

@Injectable()
export class PreferencesService {
  constructor(
    @InjectRepository(WorkspaceMemberOrm)
    private readonly repository: Repository<WorkspaceMemberOrm>
  ) {}

  async updatePreferences(memberId: string, preferences: WorkspacePreferences) {
    await this.repository.update(memberId, { preferences });
  }
}
