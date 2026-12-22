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
import { ApiOkResponse, ApiOperation, ApiParam, ApiTags } from '@nestjs/swagger';
import { EscalationPolicyOrm, WorkspaceOrm } from '@statter/database';
import { LicenseFeature } from '@statter/utils';
import { RequiresFeature } from '../../core/decorators/requires-feature.decorator';
import { FeatureGuard } from '../../core/guards/feature.guard';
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
import { SWAGGER_TAGS } from '../../core/swagger/swagger.tags';
import { SuccessResponseDto } from '../../core/swagger/success-response.dto';
import { ApiWorkspaceScoped } from '../../core/swagger/swagger.decorators';

/**
 * Escalation ladders. Each tier fires only if the previous one stayed silent,
 * and the whole chain stops the moment anyone acknowledges the incident.
 */
@ApiTags(SWAGGER_TAGS.NOTIFICATIONS)
@ApiWorkspaceScoped()
@Controller('escalation-policies')
@UseGuards(WorkspaceHeaderGuard, WorkspaceExistsGuard, WorkspaceMemberGuard, FeatureGuard)
@RequiresFeature(LicenseFeature.ESCALATION_POLICIES)
@Auth()
export class EscalationPolicyController {
  constructor(private readonly escalationPolicyService: EscalationPolicyService) {}

  @Get()
  @ApiOperation({
    summary: 'List escalation policies',
    description: 'Escalation ladders defined in the workspace.',
  })
  @ApiOkResponse({ description: 'Array of escalation policies.' })
  list(@CurrentWorkspace() workspace: WorkspaceOrm) {
    return this.escalationPolicyService.findAllByWorkspaceId(workspace.id);
  }

  @Post()
  @UseGuards(WorkspaceWriteGuard, EscalationTiersValidGuard)
  @ApiOperation({
    summary: 'Create an escalation policy',
    description: 'Creates an escalation ladder. Requires write access.',
  })
  @ApiOkResponse({ description: 'The created escalation policy.' })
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
  @ApiParam({ name: 'policyId', format: 'uuid', description: 'Escalation policy id.' })
  @ApiOperation({ summary: 'Get an escalation policy by id' })
  @ApiOkResponse({ description: 'The escalation policy.' })
  getById(
    @Param('policyId', ParseUUIDPipe) _policyId: string,
    @CurrentEscalationPolicy() policy: EscalationPolicyOrm
  ) {
    return policy;
  }

  @Patch(':policyId')
  @UseGuards(WorkspaceWriteGuard, EscalationPolicyExistsGuard, EscalationTiersValidGuard)
  @ApiParam({ name: 'policyId', format: 'uuid', description: 'Escalation policy id.' })
  @ApiOperation({
    summary: 'Update an escalation policy',
    description: 'Updates an escalation ladder. Requires write access.',
  })
  @ApiOkResponse({ description: 'The updated escalation policy.' })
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
  @ApiParam({ name: 'policyId', format: 'uuid', description: 'Escalation policy id.' })
  @ApiOperation({
    summary: 'Delete an escalation policy',
    description: 'Deletes an escalation ladder. Requires write access.',
  })
  @ApiOkResponse({ type: SuccessResponseDto })
  async remove(
    @Param('policyId', ParseUUIDPipe) _policyId: string,
    @CurrentEscalationPolicy() policy: EscalationPolicyOrm
  ) {
    await this.escalationPolicyService.deleteById(policy.id);
    return { success: true };
  }
}
