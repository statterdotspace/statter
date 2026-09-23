import { mkdirSync, writeFileSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { NestFactory } from '@nestjs/core';
import { SwaggerModule } from '@nestjs/swagger';
import { AppModule } from '../app.module';
import { buildOpenApiConfig } from '../core/swagger/setup-swagger';

/**
 * Emits the OpenAPI document to a JSON file without starting the HTTP server or
 * touching any infrastructure (DB, Redis, RabbitMQ). The app is created in
 * Nest's preview mode, which wires up the module graph and its metadata — all
 * the Swagger plugin needs — but does not instantiate providers or run
 * lifecycle hooks, so no external connection is opened.
 *
 * Output path: `--out <path>` or the `OPENAPI_OUT` env var, defaulting to
 * `openapi.json` at the app root.
 */
async function generate() {
  const app = await NestFactory.create(AppModule, {
    preview: true,
    logger: false,
    abortOnError: false,
  });

  const document = SwaggerModule.createDocument(app, buildOpenApiConfig());
  await app.close();

  const outArgIndex = process.argv.indexOf('--out');
  const outArg = outArgIndex !== -1 ? process.argv[outArgIndex + 1] : undefined;
  const outPath = resolve(process.cwd(), outArg ?? process.env['OPENAPI_OUT'] ?? 'openapi.json');

  mkdirSync(dirname(outPath), { recursive: true });
  writeFileSync(outPath, `${JSON.stringify(document, null, 2)}\n`);

  const pathCount = Object.keys(document.paths ?? {}).length;
  console.log(`OpenAPI spec written to ${outPath} (${pathCount} paths)`);
}

generate().catch((error) => {
  console.error('Failed to generate OpenAPI spec:', error);
  process.exit(1);
});
