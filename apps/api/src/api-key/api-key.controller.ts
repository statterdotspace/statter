import {
  BadRequestException,
  Body,
  ConflictException,
  Controller,
  Delete,
  Get,
  Param,
  ParseUUIDPipe,
  Patch,
  Post,
  Req,
  UseGuards,
} from '@nestjs/common';
import { ApiCreatedResponse, ApiOkResponse, ApiOperation, ApiTags } from '@nestjs/swagger';
import { EventEmitter2 } from '@nestjs/event-emitter';
import { ApiKeyOrm, UserOrm, WorkspaceOrm } from '@statter/database';
import { toDto } from '@statter/utils';
import type { Request } from 'express';
import { Auth } from '../auth/decorators/auth.decorator';
import { CurrentUser } from '../auth/decorators/current-user.decorator';
import { AuditLogAction } from '../audit-log/constants/audit-log-actions.constant';
import { AUDIT_RECORD_EVENT } from '../audit-log/events/audit-record.event';
import { buildAuditEvent } from '../audit-log/helpers/build-audit-event';
import { getApiKeyCapabilities } from '../billing/helpers/get-api-key-capabilities';
import { SWAGGER_TAGS } from '../core/swagger/swagger.tags';
import { ApiWorkspaceScoped } from '../core/swagger/swagger.decorators';
import { CurrentWorkspace } from '../workspace/decorators/current-workspace.decorator';
import { getWorkspacePlan } from '../workspace/helpers/workspace-entitlement';
import { WorkspaceExistsGuard } from '../workspace/guards/workspace-exists.guard';
import { WorkspaceHeaderGuard } from '../workspace/guards/workspace-header.guard';
import { WorkspaceMemberGuard } from '../workspace/guards/workspace-member.guard';
import { WorkspaceWriteGuard } from '../workspace/guards/workspace-write.guard';
import { ApiKeyService } from './api-key.service';
import { CurrentApiKey } from './decorators/current-api-key.decorator';
import { CreateApiKeyDto } from './dto/request/create-api-key.dto';
import { UpdateApiKeyDto } from './dto/request/update-api-key.dto';
import { ApiKeyCapabilitiesResponseDto } from './dto/response/api-key-capabilities-response.dto';
import { ApiKeyResponseDto } from './dto/response/api-key-response.dto';
import { CreatedApiKeyResponseDto } from './dto/response/created-api-key-response.dto';
import { ApiKeyExistsGuard } from './guards/api-key-exists.guard';
import { ApiKeyLimitGuard } from './guards/api-key-limit.guard';
import { generateApiKeyToken } from './helpers/api-key-token';

const MS_PER_DAY = 24 * 60 * 60 * 1000;

/**
 * Key management, from the dashboard. The keys minted here authenticate the
 * CLI, CI pipelines, inbound webhooks and heartbeat pings — see `@ApiKeyAuth()`
 * for the other side of the exchange.
 */
@ApiTags(SWAGGER_TAGS.API_KEYS)
@ApiWorkspaceScoped()
@Controller('api-keys')
@UseGuards(WorkspaceHeaderGuard, WorkspaceExistsGuard, WorkspaceMemberGuard)
@Auth()
export class ApiKeyController {
  constructor(
    private readonly apiKeyService: ApiKeyService,
    private readonly eventEmitter: EventEmitter2
  ) {}

  /**
   * What this workspace's plan allows. The dashboard renders the locked state
   * from this rather than duplicating the matrix.
   */
  @Get('capabilities')
  @ApiOperation({
    summary: 'API key capabilities',
    description: 'How many keys the workspace plan allows, and how many are already in use.',
  })
  @ApiOkResponse({ type: ApiKeyCapabilitiesResponseDto })
  async getCapabilities(@CurrentWorkspace() workspace: WorkspaceOrm) {
    const capabilities = getApiKeyCapabilities(getWorkspacePlan(workspace));
    const used = await this.apiKeyService.countActiveByWorkspaceId(workspace.id);

    return toDto(ApiKeyCapabilitiesResponseDto, { ...capabilities, used });
  }

  @Get()
  @ApiOperation({
    summary: 'List API keys',
    description: 'Active keys first, then revoked ones. Never includes the secret.',
  })
  @ApiOkResponse({ type: ApiKeyResponseDto, isArray: true })
  async list(@CurrentWorkspace() workspace: WorkspaceOrm) {
    const apiKeys = await this.apiKeyService.findManyByWorkspaceId(workspace.id);
    return apiKeys.map((apiKey) => toDto(ApiKeyResponseDto, apiKey));
  }

  @Post()
  @UseGuards(WorkspaceWriteGuard, ApiKeyLimitGuard)
  @ApiOperation({
    summary: 'Create an API key',
    description:
      'Creates a key and returns the plaintext token once. Requires write access and available plan quota.',
  })
  @ApiCreatedResponse({ type: CreatedApiKeyResponseDto })
  async create(
    @CurrentWorkspace() workspace: WorkspaceOrm,
    @CurrentUser() user: UserOrm,
    @Body() dto: CreateApiKeyDto,
    @Req() request: Request
  ) {
    const { maxExpiryDays } = getApiKeyCapabilities(getWorkspacePlan(workspace));

    if (dto.expiresInDays && dto.expiresInDays > maxExpiryDays) {
      throw new BadRequestException(
        `Your current plan allows a key lifetime of up to ${maxExpiryDays} days`
      );
    }

    const generated = generateApiKeyToken();

    const apiKey = await this.apiKeyService.create({
      workspaceId: workspace.id,
      createdById: user.id,
      name: dto.name,
      prefix: generated.prefix,
      tokenHash: generated.tokenHash,
      last4: generated.last4,
      scopes: dto.scopes,
      expiresAt: dto.expiresInDays ? new Date(Date.now() + dto.expiresInDays * MS_PER_DAY) : null,
    });

    this.eventEmitter.emit(
      AUDIT_RECORD_EVENT,
      buildAuditEvent(request, {
        workspaceId: workspace.id,
        userId: user.id,
        userEmail: user.email,
        action: AuditLogAction.API_KEY_CREATED,
        targetType: 'api_key',
        targetId: apiKey.id,
        targetLabel: apiKey.name,
        metadata: { scopes: apiKey.scopes },
      })
    );

    return toDto(CreatedApiKeyResponseDto, { ...apiKey, token: generated.token });
  }

  @Patch(':apiKeyId')
  @UseGuards(ApiKeyExistsGuard, WorkspaceWriteGuard)
  @ApiOperation({
    summary: 'Update an API key',
    description: 'Renames a key or changes its scopes. The token itself never changes.',
  })
  @ApiOkResponse({ type: ApiKeyResponseDto })
  async update(
    @Param('apiKeyId', ParseUUIDPipe) _apiKeyId: string,
    @CurrentApiKey() apiKey: ApiKeyOrm,
    @Body() dto: UpdateApiKeyDto
  ) {
    if (apiKey.revokedAt) {
      throw new ConflictException('A revoked API key cannot be changed');
    }

    const updated = await this.apiKeyService.updateById(apiKey.id, {
      name: dto.name,
      scopes: dto.scopes,
    });

    return toDto(ApiKeyResponseDto, updated);
  }

  @Post(':apiKeyId/revoke')
  @UseGuards(ApiKeyExistsGuard, WorkspaceWriteGuard)
  @ApiOperation({
    summary: 'Revoke an API key',
    description: 'Immediately stops the key from authenticating. Cannot be undone.',
  })
  @ApiOkResponse({ type: ApiKeyResponseDto })
  async revoke(
    @Param('apiKeyId', ParseUUIDPipe) _apiKeyId: string,
    @CurrentWorkspace() workspace: WorkspaceOrm,
    @CurrentApiKey() apiKey: ApiKeyOrm,
    @CurrentUser() user: UserOrm,
    @Req() request: Request
  ) {
    if (apiKey.revokedAt) {
      throw new ConflictException('This API key is already revoked');
    }

    const updated = await this.apiKeyService.updateById(apiKey.id, {
      revokedAt: new Date(),
      revokedById: user.id,
    });

    this.eventEmitter.emit(
      AUDIT_RECORD_EVENT,
      buildAuditEvent(request, {
        workspaceId: workspace.id,
        userId: user.id,
        userEmail: user.email,
        action: AuditLogAction.API_KEY_REVOKED,
        targetType: 'api_key',
        targetId: apiKey.id,
        targetLabel: apiKey.name,
      })
    );

    return toDto(ApiKeyResponseDto, updated);
  }

  @Delete(':apiKeyId')
  @UseGuards(ApiKeyExistsGuard, WorkspaceWriteGuard)
  @ApiOperation({
    summary: 'Delete an API key',
    description: 'Removes the key record entirely. Revoke instead to keep the history.',
  })
  @ApiOkResponse({ description: 'The key was deleted.' })
  async remove(
    @Param('apiKeyId', ParseUUIDPipe) _apiKeyId: string,
    @CurrentWorkspace() workspace: WorkspaceOrm,
    @CurrentApiKey() apiKey: ApiKeyOrm,
    @CurrentUser() user: UserOrm,
    @Req() request: Request
  ) {
    await this.apiKeyService.deleteById(apiKey.id);

    this.eventEmitter.emit(
      AUDIT_RECORD_EVENT,
      buildAuditEvent(request, {
        workspaceId: workspace.id,
        userId: user.id,
        userEmail: user.email,
        action: AuditLogAction.API_KEY_DELETED,
        targetType: 'api_key',
        targetId: apiKey.id,
        targetLabel: apiKey.name,
      })
    );

    return { success: true };
  }
}
