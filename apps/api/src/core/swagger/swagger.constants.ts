/** Security scheme names referenced by @ApiCookieAuth / @ApiSecurity across controllers. */
export const SWAGGER_AUTH = {
  /** JWT access token carried in the HTTP-only `accessToken` cookie. */
  COOKIE: 'accessToken',
  /** Shared secret header used by internal service-to-service endpoints (worker → api). */
  INTERNAL_API_KEY: 'internal-api-key',
  /** Workspace API key presented as `Authorization: Bearer stt_…` (CLI, CI, webhooks). */
  API_KEY: 'api-key',
} as const;

/** Header that selects the active workspace on workspace-scoped endpoints. */
export const WORKSPACE_HEADER = 'x-workspace-id';
