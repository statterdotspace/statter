import { Body, Controller, Get, Patch, UseGuards } from '@nestjs/common';
import { ApiOkResponse, ApiOperation, ApiTags } from '@nestjs/swagger';
import { WorkspaceMemberOrm, WorkspacePreferences } from '@statter/database';
import { Auth } from '../auth/decorators/auth.decorator';
import { Member } from '../members/decorators/member.decorator';
import { WorkspaceExistsGuard } from '../workspace/guards/workspace-exists.guard';
import { WorkspaceHeaderGuard } from '../workspace/guards/workspace-header.guard';
import { WorkspaceMemberGuard } from '../workspace/guards/workspace-member.guard';
import { ApiWorkspaceScoped } from '../core/swagger/swagger.decorators';
import { SWAGGER_TAGS } from '../core/swagger/swagger.tags';
import { UpdatePreferencesDto } from './dto/request/update-preferences.dto';
import { PreferencesService } from './preferences.service';

@ApiTags(SWAGGER_TAGS.PREFERENCES)
@ApiWorkspaceScoped()
@Controller('workspaces/current/preferences')
@UseGuards(WorkspaceHeaderGuard, WorkspaceExistsGuard, WorkspaceMemberGuard)
@Auth()
export class PreferencesController {
  constructor(private readonly preferencesService: PreferencesService) {}

  @Get()
  @ApiOperation({
    summary: 'Get display preferences',
    description: "The current member's saved UI preferences for this workspace.",
  })
  @ApiOkResponse({ description: 'The member preferences object (empty when none saved).' })
  get(@Member() member: WorkspaceMemberOrm): WorkspacePreferences {
    return member.preferences ?? {};
  }

  @Patch()
  @ApiOperation({
    summary: 'Update display preferences',
    description: 'Merges the given list slices over the stored preferences and returns the result.',
  })
  @ApiOkResponse({ description: 'The merged preferences object.' })
  async update(
    @Member() member: WorkspaceMemberOrm,
    @Body() dto: UpdatePreferencesDto
  ): Promise<WorkspacePreferences> {
    const merged: WorkspacePreferences = { ...(member.preferences ?? {}), ...dto };
    await this.preferencesService.updatePreferences(member.id, merged);
    return merged;
  }
}
