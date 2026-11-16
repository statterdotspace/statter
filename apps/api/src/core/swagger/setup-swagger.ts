import { INestApplication } from '@nestjs/common';
import { DocumentBuilder, OpenAPIObject, SwaggerModule } from '@nestjs/swagger';
import { SWAGGER_AUTH } from './swagger.constants';
import { SWAGGER_TAGS } from './swagger.tags';

/** Path (relative to the server root) where the Swagger UI and JSON are served. */
export const SWAGGER_PATH = 'docs';

/**
 * The OpenAPI document metadata (title, version, security schemes, tags).
 * Shared by the runtime Swagger UI and the offline spec generator so both
 * produce an identical document.
 */
export function buildOpenApiConfig() {
  return new DocumentBuilder()
    .setTitle('Statter API')
    .setDescription('REST API for the Statter uptime monitoring platform.')
    .setVersion('0.0.1')
    .addCookieAuth(
      SWAGGER_AUTH.COOKIE,
      { type: 'apiKey', in: 'cookie', name: SWAGGER_AUTH.COOKIE },
      SWAGGER_AUTH.COOKIE
    )
    .addApiKey(
      { type: 'apiKey', in: 'header', name: 'x-internal-api-key' },
      SWAGGER_AUTH.INTERNAL_API_KEY
    )
    .addBearerAuth(
      {
        type: 'http',
        scheme: 'bearer',
        description: 'Workspace API key, created under Settings → API keys.',
      },
      SWAGGER_AUTH.API_KEY
    )
    .addServer('/api', 'API (global prefix)')
    .addTag(SWAGGER_TAGS.HEALTH, 'Liveness and readiness probes')
    .addTag(SWAGGER_TAGS.AUTH, 'Authentication, OTP verification and OAuth')
    .addTag(SWAGGER_TAGS.USERS, 'Current-user profile, avatar and security settings')
    .addTag(SWAGGER_TAGS.WORKSPACES, 'Workspace lifecycle and settings')
    .addTag(SWAGGER_TAGS.MEMBERS, 'Workspace membership and roles')
    .addTag(SWAGGER_TAGS.INVITATIONS, 'Workspace invitations')
    .addTag(SWAGGER_TAGS.MONITORS, 'Monitor configuration')
    .addTag(SWAGGER_TAGS.CHECKS, 'Check results, history and monitor stats')
    .addTag(SWAGGER_TAGS.INCIDENTS, 'Incident tracking and timeline')
    .addTag(SWAGGER_TAGS.ANALYTICS, 'Uptime and latency analytics')
    .addTag(SWAGGER_TAGS.MAINTENANCE_WINDOWS, 'Planned maintenance windows')
    .addTag(SWAGGER_TAGS.NOTIFICATIONS, 'Notification channels, rules and on-call')
    .addTag(SWAGGER_TAGS.SSL, 'TLS/SSL certificate monitoring')
    .addTag(SWAGGER_TAGS.STATUS_PAGES, 'Public status pages and subscribers')
    .addTag(SWAGGER_TAGS.BILLING, 'Subscriptions and billing')
    .addTag(SWAGGER_TAGS.API_KEYS, 'API keys for CLI, CI, webhooks and heartbeats')
    .addTag(SWAGGER_TAGS.INTERNAL, 'Service-to-service endpoints (internal API key)')
    .build();
}

/**
 * Builds the OpenAPI document and mounts the Swagger UI at `/docs`
 * (JSON at `/docs-json`, YAML at `/docs-yaml`). Returns the document so it can
 * also be written to a file for downstream tooling (e.g. the docs site).
 */
export function setupSwagger(app: INestApplication): OpenAPIObject {
  const document = SwaggerModule.createDocument(app, buildOpenApiConfig());

  SwaggerModule.setup(SWAGGER_PATH, app, document, {
    swaggerOptions: { persistAuthorization: true },
  });

  return document;
}
