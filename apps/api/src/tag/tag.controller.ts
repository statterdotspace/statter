import {
  Body,
  ConflictException,
  Controller,
  Delete,
  Get,
  Param,
  ParseUUIDPipe,
  Patch,
  Post,
  UseGuards,
} from '@nestjs/common';
import { TagOrm, WorkspaceOrm } from '@statter/database';
import { toDto } from '@statter/utils';
import { Auth } from '../auth/decorators/auth.decorator';
import { CurrentWorkspace } from '../workspace/decorators/current-workspace.decorator';
import { WorkspaceExistsGuard } from '../workspace/guards/workspace-exists.guard';
import { WorkspaceHeaderGuard } from '../workspace/guards/workspace-header.guard';
import { WorkspaceMemberGuard } from '../workspace/guards/workspace-member.guard';
import { WorkspaceWriteGuard } from '../workspace/guards/workspace-write.guard';
import { CreateTagDto } from './dto/request/create-tag.dto';
import { UpdateTagDto } from './dto/request/update-tag.dto';
import { TagResponseDto } from './dto/response/tag-response.dto';
import { CurrentTag } from './decorators/current-tag.decorator';
import { TagExistsGuard } from './guards/tag-exists.guard';
import { TagService } from './tag.service';

@Controller('tags')
@UseGuards(WorkspaceHeaderGuard, WorkspaceExistsGuard, WorkspaceMemberGuard)
@Auth()
export class TagController {
  constructor(private readonly tagService: TagService) {}

  @Get()
  async list(@CurrentWorkspace() workspace: WorkspaceOrm) {
    const tags = await this.tagService.findManyByWorkspaceId(workspace.id);
    const counts = await this.tagService.countMonitorsByTagIds(tags.map((tag) => tag.id));
    return tags.map((tag) =>
      toDto(TagResponseDto, { ...tag, monitorCount: counts.get(tag.id) ?? 0 })
    );
  }

  @Post()
  @UseGuards(WorkspaceWriteGuard)
  async create(@CurrentWorkspace() workspace: WorkspaceOrm, @Body() dto: CreateTagDto) {
    const existing = await this.tagService.findByWorkspaceAndName(workspace.id, dto.name);
    if (existing) throw new ConflictException('A tag with this name already exists');

    const tag = await this.tagService.create({
      workspaceId: workspace.id,
      name: dto.name,
      color: dto.color ?? null,
    });
    return toDto(TagResponseDto, tag);
  }

  @Patch(':tagId')
  @UseGuards(TagExistsGuard, WorkspaceWriteGuard)
  async update(
    @Param('tagId', ParseUUIDPipe) _tagId: string,
    @CurrentWorkspace() workspace: WorkspaceOrm,
    @CurrentTag() tag: TagOrm,
    @Body() dto: UpdateTagDto
  ) {
    if (dto.name && dto.name !== tag.name) {
      const existing = await this.tagService.findByWorkspaceAndName(workspace.id, dto.name);
      if (existing) throw new ConflictException('A tag with this name already exists');
    }

    const updated = await this.tagService.updateById(tag.id, {
      name: dto.name,
      color: dto.color,
    });
    return toDto(TagResponseDto, updated);
  }

  @Delete(':tagId')
  @UseGuards(TagExistsGuard, WorkspaceWriteGuard)
  async remove(@Param('tagId', ParseUUIDPipe) _tagId: string, @CurrentTag() tag: TagOrm) {
    await this.tagService.deleteById(tag.id);
    return { success: true };
  }
}
