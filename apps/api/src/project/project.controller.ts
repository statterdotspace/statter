import {
  Body,
  Controller,
  Delete,
  Get,
  Param,
  ParseUUIDPipe,
  Patch,
  Post,
  Query,
  NotFoundException,
  UseGuards,
} from '@nestjs/common';
import {
  ApiCreatedResponse,
  ApiNotFoundResponse,
  ApiOkResponse,
  ApiOperation,
  ApiParam,
  ApiTags,
} from '@nestjs/swagger';
import { ProjectOrm, WorkspaceOrm } from '@statter/database';
import { slugify, toDto, toPaginatedDto } from '@statter/utils';
import { Auth } from '../auth/decorators/auth.decorator';
import { CurrentUser } from '../auth/decorators/current-user.decorator';
import { CurrentWorkspace } from '../workspace/decorators/current-workspace.decorator';
import { WorkspaceExistsGuard } from '../workspace/guards/workspace-exists.guard';
import { WorkspaceHeaderGuard } from '../workspace/guards/workspace-header.guard';
import { WorkspaceMemberGuard } from '../workspace/guards/workspace-member.guard';
import { WorkspaceWriteGuard } from '../workspace/guards/workspace-write.guard';
import { CreateProjectDto } from './dto/request/create-project.dto';
import { UpdateProjectDto } from './dto/request/update-project.dto';
import { ProjectResponseDto } from './dto/response/project-response.dto';
import { CurrentProject } from './decorators/current-project.decorator';
import { ProjectExistsGuard } from './guards/project-exists.guard';
import { ProjectLimitGuard } from './guards/project-limit.guard';
import { ProjectWriteGuard } from './guards/project-write.guard';
import { ProjectService } from './project.service';
import { ListProjectsQueryDto } from './dto/request/list-projects-query.dto';
import { SWAGGER_TAGS } from '../core/swagger/swagger.tags';
import { SuccessResponseDto } from '../core/swagger/success-response.dto';
import { ApiWorkspaceScoped } from '../core/swagger/swagger.decorators';
import { ApiPaginatedResponse } from '../core/swagger/api-paginated-response.decorator';

@ApiTags(SWAGGER_TAGS.PROJECTS)
@ApiWorkspaceScoped()
@Controller('projects')
@UseGuards(WorkspaceHeaderGuard, WorkspaceExistsGuard, WorkspaceMemberGuard)
@Auth()
export class ProjectController {
  constructor(private readonly projectService: ProjectService) {}

  @Post()
  @UseGuards(WorkspaceWriteGuard, ProjectLimitGuard)
  @ApiOperation({ summary: 'Create a project', description: 'Creates a project in the current workspace. Requires write access and available plan quota.' })
  @ApiCreatedResponse({ type: ProjectResponseDto })
  async create(
    @CurrentWorkspace() workspace: WorkspaceOrm,
    @CurrentUser('id') userId: string,
    @Body() dto: CreateProjectDto
  ) {
    const project = await this.projectService.create({
      workspaceId: workspace.id,
      createdById: userId,
      name: dto.name,
      slug: slugify(dto.name),
      description: dto.description,
    });

    return toDto(ProjectResponseDto, project);
  }

  @Get()
  @ApiOperation({ summary: 'List projects', description: 'Returns projects in the current workspace, paginated and filterable.' })
  @ApiPaginatedResponse(ProjectResponseDto)
  async list(
    @CurrentWorkspace() workspace: WorkspaceOrm,
    @Query() query: ListProjectsQueryDto
  ) {
    const page = query.page ?? 1;
    const perPage = query.perPage ?? 10;

    const projects = await this.projectService.findManyByWorkspaceId(workspace.id, {
      page,
      perPage,
      search: query.search,
      sortBy: query.sortBy,
      sortOrder: query.sortOrder,
    });

    return toPaginatedDto(ProjectResponseDto, projects);
  }

  @Get(':projectId')
  @UseGuards(ProjectExistsGuard)
  @ApiParam({ name: 'projectId', format: 'uuid', description: 'Project id.' })
  @ApiOperation({ summary: 'Get a project by id' })
  @ApiOkResponse({ type: ProjectResponseDto })
  @ApiNotFoundResponse({ description: 'Project not found in workspace.' })
  getById(
    @Param('projectId', ParseUUIDPipe) _projectId: string,
    @CurrentProject() project: ProjectOrm
  ) {
    return toDto(ProjectResponseDto, project);
  }

  @Get('slug/:projectSlug')
  @ApiParam({ name: 'projectSlug', description: 'Project slug, unique within the workspace.' })
  @ApiOperation({ summary: 'Get a project by slug' })
  @ApiOkResponse({ type: ProjectResponseDto })
  @ApiNotFoundResponse({ description: 'Project not found in workspace.' })
  async getBySlug(
    @CurrentWorkspace() workspace: WorkspaceOrm,
    @Param('projectSlug') projectSlug: string
  ) {
    const project = await this.projectService.findBySlugInWorkspace(workspace.id, projectSlug);

    if (!project) {
      throw new NotFoundException('Project not found in workspace');
    }

    return toDto(ProjectResponseDto, project);
  }

  @Patch(':projectId')
  @UseGuards(ProjectExistsGuard, ProjectWriteGuard)
  @ApiParam({ name: 'projectId', format: 'uuid', description: 'Project id.' })
  @ApiOperation({ summary: 'Update a project', description: 'Updates name, description and/or slug. Requires write access.' })
  @ApiOkResponse({ type: ProjectResponseDto })
  async update(
    @Param('projectId', ParseUUIDPipe) _projectId: string,
    @CurrentProject() project: ProjectOrm,
    @Body() dto: UpdateProjectDto
  ) {
    const updated = await this.projectService.update(project.id, {
      name: dto.name,
      description: dto.description,
      slug: dto.slug ? slugify(dto.slug) : project.slug,
    });

    return toDto(ProjectResponseDto, updated);
  }

  @Delete(':projectId')
  @UseGuards(ProjectExistsGuard, ProjectWriteGuard)
  @ApiParam({ name: 'projectId', format: 'uuid', description: 'Project id.' })
  @ApiOperation({ summary: 'Delete a project', description: 'Deletes the project and its monitors. Requires write access.' })
  @ApiOkResponse({ type: SuccessResponseDto })
  async remove(
    @Param('projectId', ParseUUIDPipe) _projectId: string,
    @CurrentProject() project: ProjectOrm
  ) {
    await this.projectService.delete(project.id);
    return { success: true };
  }
}
