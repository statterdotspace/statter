import { applyDecorators } from '@nestjs/common';
import {
  ApiCookieAuth,
  ApiForbiddenResponse,
  ApiHeader,
  ApiUnauthorizedResponse,
} from '@nestjs/swagger';
import { SWAGGER_AUTH, WORKSPACE_HEADER } from './swagger.constants';

/**
 * Endpoint requires a valid JWT access-token cookie (`@Auth()` guard chain).
 * Documents the cookie security scheme and the 401 failure mode.
 */
export const ApiAuth = () =>
  applyDecorators(
    ApiCookieAuth(SWAGGER_AUTH.COOKIE),
    ApiUnauthorizedResponse({ description: 'Missing or invalid access token.' })
  );

/**
 * Documents the `x-workspace-id` header plus the 403 failure mode for a single
 * endpoint whose controller is already authenticated at the class level.
 */
export const ApiWorkspaceHeader = () =>
  applyDecorators(
    ApiHeader({
      name: WORKSPACE_HEADER,
      description: 'Active workspace id (UUID).',
      required: true,
      schema: { type: 'string', format: 'uuid' },
    }),
    ApiForbiddenResponse({ description: 'Caller is not a member of the workspace.' })
  );

/**
 * Endpoint is authenticated *and* scoped to a workspace via the
 * `x-workspace-id` header (workspace guard chain). Adds the header parameter
 * plus the 401/403 failure modes on top of {@link ApiAuth}.
 */
export const ApiWorkspaceScoped = () =>
  applyDecorators(
    ApiCookieAuth(SWAGGER_AUTH.COOKIE),
    ApiHeader({
      name: WORKSPACE_HEADER,
      description: 'Active workspace id (UUID).',
      required: true,
      schema: { type: 'string', format: 'uuid' },
    }),
    ApiUnauthorizedResponse({ description: 'Missing or invalid access token.' }),
    ApiForbiddenResponse({ description: 'Caller is not a member of the workspace.' })
  );
