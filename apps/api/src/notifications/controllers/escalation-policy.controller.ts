import {
  Body,
  Controller,
  Delete,
  Get,
  Param,
  ParseUUIDPipe,
  Patch,
  Post,
  UseGuards,
} from '@nestjs/common';
import { EscalationPolicyOrm, WorkspaceOrm } from '@statter/database';
import { Auth } from '../../auth/decorators/auth.decorator';
import { CurrentWorkspace } from '../../workspace/decorators/current-workspace.decorator';
import { WorkspaceExistsGuard } from '../../workspace/guards/workspace-exists.guard';
import { WorkspaceHeaderGuard } from '../../workspace/guards/workspace-header.guard';
import { WorkspaceMemberGuard } from '../../workspace/guards/workspace-member.guard';
import { WorkspaceWriteGuard } from '../../workspace/guards/workspace-write.guard';
import { CurrentEscalationPolicy } from '../decorators/current-escalation-policy.decorator';
import {
  CreateEscalationPolicyDto,
  UpdateEscalationPolicyDto,
} from '../dto/request/escalation-policy.dto';
import { EscalationPolicyExistsGuard } from '../guards/escalation-policy-exists.guard';
import { EscalationTiersValidGuard } from '../guards/escalation-tiers-valid.guard';
import { EscalationPolicyService } from '../services/escalation-policy.service';

/**
 * Escalation ladders. Each tier fires only if the previous one stayed silent,
 * and the whole chain stops the moment anyone acknowledges the incident.
 */
@Controller('escalation-policies')
@UseGuards(WorkspaceHeaderGuard, WorkspaceExistsGuard, WorkspaceMemberGuard)
@Auth()
export class EscalationPolicyController {
  constructor(private readonly escalationPolicyService: EscalationPolicyService) {}

  @Get()
  list(@CurrentWorkspace() workspace: WorkspaceOrm) {
    return this.escalationPolicyService.findAllByWorkspaceId(workspace.id);
  }

  @Post()
  @UseGuards(WorkspaceWriteGuard, EscalationTiersValidGuard)
  async create(
    @CurrentWorkspace() workspace: WorkspaceOrm,
    @Body() dto: CreateEscalationPolicyDto
  ) {
    const created = await this.escalationPolicyService.create({
      workspaceId: workspace.id,
      name: dto.name,
      description: dto.description ?? null,
      isDefault: dto.isDefault ?? false,
      tiers: dto.tiers,
      repeatTimes: dto.repeatTimes ?? 0,
    });

    // Only one policy per workspace may be the fallback.
    if (created.isDefault) {
      await this.escalationPolicyService.clearDefaultExcept(workspace.id, created.id);
    }

    return created;
  }

  @Get(':policyId')
  @UseGuards(EscalationPolicyExistsGuard)
  getById(
    @Param('policyId', ParseUUIDPipe) _policyId: string,
    @CurrentEscalationPolicy() policy: EscalationPolicyOrm
  ) {
    return policy;
  }

  @Patch(':policyId')
  @UseGuards(WorkspaceWriteGuard, EscalationPolicyExistsGuard, EscalationTiersValidGuard)
  async update(
    @Param('policyId', ParseUUIDPipe) _policyId: string,
    @CurrentWorkspace() workspace: WorkspaceOrm,
    @CurrentEscalationPolicy() policy: EscalationPolicyOrm,
    @Body() dto: UpdateEscalationPolicyDto
  ) {
    const updated = await this.escalationPolicyService.updateById(policy.id, dto);
    if (updated.isDefault) {
      await this.escalationPolicyService.clearDefaultExcept(workspace.id, updated.id);
    }

    return updated;
  }

  @Delete(':policyId')
  @UseGuards(WorkspaceWriteGuard, EscalationPolicyExistsGuard)
  async remove(
    @Param('policyId', ParseUUIDPipe) _policyId: string,
    @CurrentEscalationPolicy() policy: EscalationPolicyOrm
  ) {
    await this.escalationPolicyService.deleteById(policy.id);
    return { success: true };
  }
}
