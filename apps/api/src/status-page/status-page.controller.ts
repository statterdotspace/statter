import {
  BadRequestException,
  Body,
  Controller,
  Delete,
  Get,
  Param,
  ParseUUIDPipe,
  Patch,
  Post,
  Put,
  Query,
  UseGuards,
} from '@nestjs/common';
import {
  StatusPageDomainStatus,
  StatusPageOrm,
  StatusPageVisibility,
  UserOrm,
  WorkspaceOrm,
} from '@statter/database';
import { slugify, toDto, toPaginatedDto } from '@statter/utils';
import { randomBytes } from 'crypto';
import { Auth } from '../auth/decorators/auth.decorator';
import { CurrentUser } from '../auth/decorators/current-user.decorator';
import { hashPassword } from '../auth/helpers/password.helpers';
import { getStatusPageCapabilities } from '../billing/helpers/get-status-page-capabilities';
import { getWorkspacePlan } from '../workspace/helpers/workspace-entitlement';
import { StorageService } from '../core/modules/storage/storage.service';
import { UploadUrlResponseDto } from '../core/modules/storage/dto/response/upload-url-response.dto';
import { CurrentWorkspace } from '../workspace/decorators/current-workspace.decorator';
import { WorkspaceExistsGuard } from '../workspace/guards/workspace-exists.guard';
import { WorkspaceHeaderGuard } from '../workspace/guards/workspace-header.guard';
import { WorkspaceMemberGuard } from '../workspace/guards/workspace-member.guard';
import { WorkspaceWriteGuard } from '../workspace/guards/workspace-write.guard';
import { CurrentStatusPage } from './decorators/current-status-page.decorator';
import { RequiresStatusPageCapability } from './decorators/requires-status-page-capability.decorator';
import { CreateStatusPageDto } from './dto/request/create-status-page.dto';
import { GenerateStatusPageAssetUploadUrlDto } from './dto/request/generate-status-page-asset-upload-url.dto';
import { ListStatusPagesQueryDto } from './dto/request/list-status-pages-query.dto';
import { SetCustomDomainDto } from './dto/request/set-custom-domain.dto';
import { UpdateStatusPageDto } from './dto/request/update-status-page.dto';
import { StatusPageResponseDto } from './dto/response/status-page-response.dto';
import { StatusPageAccessSettingsGuard } from './guards/status-page-access-settings.guard';
import { StatusPageCapabilityGuard } from './guards/status-page-capability.guard';
import { StatusPageDomainAvailableGuard } from './guards/status-page-domain-available.guard';
import { StatusPageExistsGuard } from './guards/status-page-exists.guard';
import { StatusPageFeaturesGuard } from './guards/status-page-features.guard';
import { StatusPageHasCustomDomainGuard } from './guards/status-page-has-custom-domain.guard';
import { StatusPageLimitGuard } from './guards/status-page-limit.guard';
import { StatusPageSlugAvailableGuard } from './guards/status-page-slug-available.guard';
import { formatDomain } from './helpers/normalize-domain';
import { StatusPageDomainService } from './services/status-page-domain.service';
import { StatusPageService } from './services/status-page.service';

@Controller('status-pages')
@UseGuards(WorkspaceHeaderGuard, WorkspaceExistsGuard, WorkspaceMemberGuard)
@Auth()
export class StatusPageController {
  constructor(
    private readonly statusPageService: StatusPageService,
    private readonly domainService: StatusPageDomainService,
    private readonly storageService: StorageService
  ) {}

  /**
   * What this workspace's plan allows. The dashboard renders locked controls
   * from this rather than duplicating the matrix.
   */
  @Get('capabilities')
  getCapabilities(@CurrentWorkspace() workspace: WorkspaceOrm) {
    return getStatusPageCapabilities(getWorkspacePlan(workspace));
  }

  @Get()
  async list(@CurrentWorkspace() workspace: WorkspaceOrm, @Query() query: ListStatusPagesQueryDto) {
    const result = await this.statusPageService.findManyByWorkspaceId(workspace.id, {
      page: query.page,
      perPage: query.perPage,
      search: query.search,
    });

    return toPaginatedDto(StatusPageResponseDto, result);
  }

  @Post()
  @UseGuards(WorkspaceWriteGuard, StatusPageLimitGuard, StatusPageSlugAvailableGuard)
  async create(
    @CurrentWorkspace() workspace: WorkspaceOrm,
    @CurrentUser() user: UserOrm,
    @Body() dto: CreateStatusPageDto
  ) {
    const capabilities = getStatusPageCapabilities(getWorkspacePlan(workspace));
    const slug = await this.getSlug(dto.slug ?? dto.name);

    const created = await this.statusPageService.create({
      workspaceId: workspace.id,
      createdById: user.id,
      name: dto.name,
      slug,
      headline: dto.headline ?? null,
      description: dto.description ?? null,
      // Defaults are chosen so a freshly created page already behaves sensibly:
      // it shows as much history as the plan permits and lets visitors pick a
      // theme, but stays unpublished until the operator is ready.
      historyDays: Math.min(90, capabilities.maxHistoryDays),
      themeToggleEnabled: capabilities.themeToggle,
    });

    return toDto(StatusPageResponseDto, created);
  }

  /**
   * Appends a short suffix until the slug is free, so creating "API" twice does
   * not fail on the global uniqueness constraint.
   */
  private async getSlug(source: string): Promise<string> {
    const base = slugify(source).slice(0, 55) || 'status';

    if (!(await this.statusPageService.isSlugTaken(base))) return base;

    for (let attempt = 0; attempt < 5; attempt += 1) {
      const candidate = `${base}-${randomBytes(3).toString('hex')}`;
      if (!(await this.statusPageService.isSlugTaken(candidate))) return candidate;
    }

    throw new BadRequestException('Could not allocate a status page address, please pick one');
  }

  @Get(':statusPageId')
  @UseGuards(StatusPageExistsGuard)
  getById(
    @Param('statusPageId', ParseUUIDPipe) _id: string,
    @CurrentStatusPage() statusPage: StatusPageOrm
  ) {
    return toDto(StatusPageResponseDto, statusPage);
  }

  @Patch(':statusPageId')
  @UseGuards(
    WorkspaceWriteGuard,
    StatusPageExistsGuard,
    StatusPageFeaturesGuard,
    StatusPageAccessSettingsGuard,
    StatusPageSlugAvailableGuard
  )
  async update(
    @Param('statusPageId', ParseUUIDPipe) _id: string,
    @CurrentStatusPage() statusPage: StatusPageOrm,
    @Body() dto: UpdateStatusPageDto
  ) {
    // TypeORM's update ignores undefined columns, so every field maps straight
    // from the DTO — unset fields stay `undefined` and are left untouched. Slug,
    // CSS and empty-allowlist normalisation happen in the DTO; the plan's history
    // cap is enforced by StatusPageFeaturesGuard. The only interdependency left:
    // switching to public clears the credentials the guard no longer requires.
    const goingPublic = dto.visibility === StatusPageVisibility.PUBLIC;

    const updated = await this.statusPageService.updateById(statusPage.id, {
      name: dto.name,
      slug: dto.slug,
      headline: dto.headline,
      description: dto.description,
      isPublished: dto.isPublished,
      logoUrl: dto.logoUrl,
      faviconUrl: dto.faviconUrl,
      brandColor: dto.brandColor,
      accentColor: dto.accentColor,
      layout: dto.layout,
      defaultTheme: dto.defaultTheme,
      themeToggleEnabled: dto.themeToggleEnabled,
      hideBranding: dto.hideBranding,
      customCss: dto.customCss,
      visibility: dto.visibility,
      passwordHash: goingPublic
        ? null
        : dto.password === undefined
          ? undefined
          : dto.password
            ? await hashPassword(dto.password)
            : null,
      ipAllowlist: goingPublic ? null : dto.ipAllowlist,
      historyDays: dto.historyDays,
      showUptimePct: dto.showUptimePct,
      showLatencyChart: dto.showLatencyChart,
      timezone: dto.timezone,
      supportUrl: dto.supportUrl,
      contactEmail: dto.contactEmail,
      subscriptionsEnabled: dto.subscriptionsEnabled,
    });

    return toDto(StatusPageResponseDto, updated);
  }

  @Delete(':statusPageId')
  @UseGuards(WorkspaceWriteGuard, StatusPageExistsGuard)
  async remove(
    @Param('statusPageId', ParseUUIDPipe) _id: string,
    @CurrentStatusPage() statusPage: StatusPageOrm
  ) {
    await this.statusPageService.deleteById(statusPage.id);
    return { success: true };
  }

  @Post(':statusPageId/assets/upload-url')
  @UseGuards(WorkspaceWriteGuard, StatusPageExistsGuard, StatusPageCapabilityGuard)
  @RequiresStatusPageCapability('customLogo')
  async generateAssetUploadUrl(
    @Param('statusPageId', ParseUUIDPipe) _id: string,
    @CurrentWorkspace() workspace: WorkspaceOrm,
    @CurrentStatusPage() statusPage: StatusPageOrm,
    @Body() dto: GenerateStatusPageAssetUploadUrlDto
  ) {
    const payload = await this.storageService.generatePresignedUploadUrl({
      ownerPath: `workspaces/${workspace.id}/status-pages/${statusPage.id}/${dto.variant}`,
      fileName: dto.fileName,
      contentType: dto.contentType,
    });

    return toDto(UploadUrlResponseDto, payload);
  }

  @Put(':statusPageId/domain')
  @UseGuards(
    WorkspaceWriteGuard,
    StatusPageExistsGuard,
    StatusPageFeaturesGuard,
    StatusPageDomainAvailableGuard
  )
  async setDomain(
    @Param('statusPageId', ParseUUIDPipe) _id: string,
    @CurrentStatusPage() statusPage: StatusPageOrm,
    @Body() dto: SetCustomDomainDto
  ) {
    const customDomain = formatDomain(dto.customDomain);

    // A new domain always restarts verification: the previous token proved
    // control of a different name.
    const updated = await this.statusPageService.updateById(statusPage.id, {
      customDomain,
      domainStatus: StatusPageDomainStatus.PENDING,
      domainVerificationToken: randomBytes(24).toString('hex'),
      domainVerifiedAt: null,
      domainLastCheckedAt: null,
      domainError: null,
    });

    return {
      statusPage: toDto(StatusPageResponseDto, updated),
      instructions: this.domainService.buildDnsInstructions(updated!),
    };
  }

  @Get(':statusPageId/domain')
  @UseGuards(StatusPageExistsGuard)
  getDomain(
    @Param('statusPageId', ParseUUIDPipe) _id: string,
    @CurrentStatusPage() statusPage: StatusPageOrm
  ) {
    return {
      statusPage: toDto(StatusPageResponseDto, statusPage),
      instructions: statusPage.customDomain
        ? this.domainService.buildDnsInstructions(statusPage)
        : null,
    };
  }

  @Post(':statusPageId/domain/verify')
  @UseGuards(WorkspaceWriteGuard, StatusPageExistsGuard, StatusPageHasCustomDomainGuard)
  async verifyDomain(
    @Param('statusPageId', ParseUUIDPipe) _id: string,
    @CurrentStatusPage() statusPage: StatusPageOrm
  ) {
    const updated = await this.domainService.verify(statusPage);
    return {
      statusPage: toDto(StatusPageResponseDto, updated),
      instructions: this.domainService.buildDnsInstructions(updated),
    };
  }

  @Delete(':statusPageId/domain')
  @UseGuards(WorkspaceWriteGuard, StatusPageExistsGuard)
  async removeDomain(
    @Param('statusPageId', ParseUUIDPipe) _id: string,
    @CurrentStatusPage() statusPage: StatusPageOrm
  ) {
    const updated = await this.statusPageService.updateById(statusPage.id, {
      customDomain: null,
      domainStatus: StatusPageDomainStatus.NONE,
      domainVerificationToken: null,
      domainVerifiedAt: null,
      domainLastCheckedAt: null,
      domainError: null,
    });

    return toDto(StatusPageResponseDto, updated);
  }
}
