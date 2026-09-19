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
import { StatusPageComponentOrm, StatusPageGroupOrm, StatusPageOrm } from '@statter/database';
import { toDto } from '@statter/utils';
import { Auth } from '../auth/decorators/auth.decorator';
import { WorkspaceExistsGuard } from '../workspace/guards/workspace-exists.guard';
import { WorkspaceHeaderGuard } from '../workspace/guards/workspace-header.guard';
import { WorkspaceMemberGuard } from '../workspace/guards/workspace-member.guard';
import { WorkspaceWriteGuard } from '../workspace/guards/workspace-write.guard';
import { CurrentStatusPage } from './decorators/current-status-page.decorator';
import { CurrentStatusPageComponent } from './decorators/current-status-page-component.decorator';
import { CurrentStatusPageGroup } from './decorators/current-status-page-group.decorator';
import { RequiresStatusPageCapability } from './decorators/requires-status-page-capability.decorator';
import {
  CreateStatusPageComponentDto,
  CreateStatusPageGroupDto,
  ReorderStatusPageLayoutDto,
  UpdateStatusPageComponentDto,
  UpdateStatusPageGroupDto,
} from './dto/request/component.dto';
import {
  StatusPageComponentResponseDto,
  StatusPageGroupResponseDto,
  StatusPageLayoutResponseDto,
} from './dto/response/status-page-component-response.dto';
import { BodyMonitorBelongsToWorkspaceGuard } from './guards/body-monitor-belongs-to-workspace.guard';
import { BodyStatusPageGroupBelongsToPageGuard } from './guards/body-status-page-group-belongs-to-page.guard';
import { ReorderGroupsBelongToPageGuard } from './guards/reorder-groups-belong-to-page.guard';
import { StatusPageCapabilityGuard } from './guards/status-page-capability.guard';
import { StatusPageComponentExistsGuard } from './guards/status-page-component-exists.guard';
import { StatusPageExistsGuard } from './guards/status-page-exists.guard';
import { StatusPageGroupExistsGuard } from './guards/status-page-group-exists.guard';
import { StatusPageComponentService } from './services/status-page-component.service';

@Controller('status-pages/:statusPageId')
@UseGuards(WorkspaceHeaderGuard, WorkspaceExistsGuard, WorkspaceMemberGuard, StatusPageExistsGuard)
@Auth()
export class StatusPageComponentController {
  constructor(private readonly componentService: StatusPageComponentService) {}

  /** Groups and components in one call — the editor renders the whole tree. */
  @Get('layout')
  async getLayout(
    @Param('statusPageId', ParseUUIDPipe) _id: string,
    @CurrentStatusPage() statusPage: StatusPageOrm
  ) {
    const [groups, components] = await Promise.all([
      this.componentService.findGroupsByPageId(statusPage.id),
      this.componentService.findComponentsByPageId(statusPage.id),
    ]);

    return toDto(StatusPageLayoutResponseDto, { groups, components });
  }

  // --- components -----------------------------------------------------------

  @Post('components')
  @UseGuards(
    WorkspaceWriteGuard,
    BodyMonitorBelongsToWorkspaceGuard,
    BodyStatusPageGroupBelongsToPageGuard
  )
  async createComponent(
    @Param('statusPageId', ParseUUIDPipe) _id: string,
    @CurrentStatusPage() statusPage: StatusPageOrm,
    @Body() dto: CreateStatusPageComponentDto
  ) {
    const position = await this.componentService.nextComponentPosition(
      statusPage.id,
      dto.groupId ?? null
    );

    const created = await this.componentService.createComponent({
      statusPageId: statusPage.id,
      groupId: dto.groupId ?? null,
      monitorId: dto.monitorId ?? null,
      name: dto.name,
      description: dto.description ?? null,
      position,
      showUptime: dto.showUptime ?? true,
      isVisible: dto.isVisible ?? true,
    });

    return toDto(StatusPageComponentResponseDto, created);
  }

  @Patch('components/:componentId')
  @UseGuards(
    WorkspaceWriteGuard,
    StatusPageComponentExistsGuard,
    BodyMonitorBelongsToWorkspaceGuard,
    BodyStatusPageGroupBelongsToPageGuard
  )
  async updateComponent(
    @Param('statusPageId', ParseUUIDPipe) _pageId: string,
    @Param('componentId', ParseUUIDPipe) _componentId: string,
    @CurrentStatusPage() statusPage: StatusPageOrm,
    @CurrentStatusPageComponent() component: StatusPageComponentOrm,
    @Body() dto: UpdateStatusPageComponentDto
  ) {
    const patch: Partial<StatusPageComponentOrm> = {
      name: dto.name,
      description: dto.description,
      monitorId: dto.monitorId,
      showUptime: dto.showUptime,
      isVisible: dto.isVisible,
    };

    if (dto.groupId !== undefined) {
      patch.groupId = dto.groupId ?? null;
      patch.position = await this.componentService.nextComponentPosition(
        statusPage.id,
        patch.groupId
      );
    }

    const updated = await this.componentService.updateComponentById(component.id, patch);
    return toDto(StatusPageComponentResponseDto, updated);
  }

  @Delete('components/:componentId')
  @UseGuards(WorkspaceWriteGuard, StatusPageComponentExistsGuard)
  async removeComponent(
    @Param('statusPageId', ParseUUIDPipe) _pageId: string,
    @Param('componentId', ParseUUIDPipe) _componentId: string,
    @CurrentStatusPageComponent() component: StatusPageComponentOrm
  ) {
    await this.componentService.deleteComponentById(component.id);
    return { success: true };
  }

  // --- groups ---------------------------------------------------------------

  @Post('groups')
  @UseGuards(WorkspaceWriteGuard, StatusPageCapabilityGuard)
  @RequiresStatusPageCapability('componentGroups')
  async createGroup(
    @Param('statusPageId', ParseUUIDPipe) _id: string,
    @CurrentStatusPage() statusPage: StatusPageOrm,
    @Body() dto: CreateStatusPageGroupDto
  ) {
    const position = await this.componentService.nextGroupPosition(statusPage.id);

    const created = await this.componentService.createGroup({
      statusPageId: statusPage.id,
      name: dto.name,
      description: dto.description ?? null,
      position,
      collapsedByDefault: dto.collapsedByDefault ?? false,
    });

    return toDto(StatusPageGroupResponseDto, created);
  }

  @Patch('groups/:groupId')
  @UseGuards(WorkspaceWriteGuard, StatusPageGroupExistsGuard)
  async updateGroup(
    @Param('statusPageId', ParseUUIDPipe) _pageId: string,
    @Param('groupId', ParseUUIDPipe) _groupId: string,
    @CurrentStatusPageGroup() group: StatusPageGroupOrm,
    @Body() dto: UpdateStatusPageGroupDto
  ) {
    const updated = await this.componentService.updateGroupById(group.id, {
      name: dto.name,
      description: dto.description,
      collapsedByDefault: dto.collapsedByDefault,
    });
    return toDto(StatusPageGroupResponseDto, updated);
  }

  /** Deleting a group keeps its components — they move to the page's top level. */
  @Delete('groups/:groupId')
  @UseGuards(WorkspaceWriteGuard, StatusPageGroupExistsGuard)
  async removeGroup(
    @Param('statusPageId', ParseUUIDPipe) _pageId: string,
    @Param('groupId', ParseUUIDPipe) _groupId: string,
    @CurrentStatusPageGroup() group: StatusPageGroupOrm
  ) {
    await this.componentService.deleteGroupById(group.id);
    return { success: true };
  }

  // --- ordering -------------------------------------------------------------

  /**
   * Persists a drag-and-drop result. The client sends the arrangement it is
   * already rendering, so the response is the freshly-read layout it can
   * reconcile against.
   */
  @Post('layout/reorder')
  @UseGuards(WorkspaceWriteGuard, ReorderGroupsBelongToPageGuard)
  async reorderLayout(
    @Param('statusPageId', ParseUUIDPipe) _id: string,
    @CurrentStatusPage() statusPage: StatusPageOrm,
    @Body() dto: ReorderStatusPageLayoutDto
  ) {
    await Promise.all([
      await this.componentService.applyGroupPlacements(statusPage.id, dto.groups),
      await this.componentService.applyComponentPlacements(
        statusPage.id,
        dto.components.map((placement) => ({
          id: placement.id,
          groupId: placement.groupId ?? null,
          position: placement.position,
        }))
      ),
    ]);

    return this.getLayout(statusPage.id, statusPage);
  }
}
