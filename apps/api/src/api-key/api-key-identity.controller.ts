import { Controller, Get } from '@nestjs/common';
import { ApiOkResponse, ApiOperation, ApiTags } from '@nestjs/swagger';
import { ApiKeyOrm, WorkspaceOrm } from '@statter/database';
import { toDto } from '@statter/utils';
import { SWAGGER_TAGS } from '../core/swagger/swagger.tags';
import { CurrentWorkspace } from '../workspace/decorators/current-workspace.decorator';
import { ApiKeyAuth } from './decorators/api-key-auth.decorator';
import { CurrentApiKey } from './decorators/current-api-key.decorator';
import { ApiKeyIdentityResponseDto } from './dto/response/api-key-identity-response.dto';

/**
 * The one endpoint authenticated by the key itself: what a CLI calls after
 * `statter login` to confirm the token works and show which workspace it
 * belongs to. Separate from {@link ApiKeyController} because that controller is
 * cookie-authenticated at the class level.
 */
@ApiTags(SWAGGER_TAGS.API_KEYS)
@Controller('api-keys')
export class ApiKeyIdentityController {
  @Get('verify')
  @ApiKeyAuth()
  @ApiOperation({
    summary: 'Verify an API key',
    description:
      'Returns the workspace and scopes behind the presented key. Authenticated with the key itself (`Authorization: Bearer stt_…` or `x-api-key`).',
  })
  @ApiOkResponse({ type: ApiKeyIdentityResponseDto })
  verify(@CurrentApiKey() apiKey: ApiKeyOrm, @CurrentWorkspace() workspace: WorkspaceOrm) {
    return toDto(ApiKeyIdentityResponseDto, {
      workspaceId: workspace.id,
      workspaceName: workspace.name,
      workspaceSlug: workspace.slug,
      keyId: apiKey.id,
      keyName: apiKey.name,
      prefix: apiKey.prefix,
      scopes: apiKey.scopes,
      expiresAt: apiKey.expiresAt,
    });
  }
}
