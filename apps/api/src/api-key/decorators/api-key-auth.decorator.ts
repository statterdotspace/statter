import { applyDecorators, SetMetadata, UseGuards } from '@nestjs/common';
import { ApiSecurity, ApiForbiddenResponse, ApiUnauthorizedResponse } from '@nestjs/swagger';
import { ApiKeyScope } from '@statter/database';
import { SWAGGER_AUTH } from '../../core/swagger/swagger.constants';
import { API_KEY_SCOPES_METADATA_KEY } from '../constants/metadata.constants';
import { ApiKeyAuthGuard } from '../guards/api-key-auth.guard';
import { ApiKeyScopesGuard } from '../guards/api-key-scopes.guard';

/**
 * Authenticates a route with a workspace API key instead of a session cookie:
 * what the CLI, a CI pipeline, an inbound webhook or a heartbeat ping uses.
 *
 * The guard resolves the key's workspace onto the request, so a handler reads
 * `@CurrentWorkspace()` exactly as it would on a dashboard route. Every scope
 * listed here must be present on the key.
 */
export const ApiKeyAuth = (...scopes: ApiKeyScope[]): MethodDecorator & ClassDecorator =>
  applyDecorators(
    UseGuards(ApiKeyAuthGuard, ApiKeyScopesGuard),
    SetMetadata(API_KEY_SCOPES_METADATA_KEY, scopes),
    ApiSecurity(SWAGGER_AUTH.API_KEY),
    ApiUnauthorizedResponse({ description: 'Missing, unknown, expired or revoked API key.' }),
    ApiForbiddenResponse({ description: 'The key does not carry the required scope.' })
  );
