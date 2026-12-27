import { validateSecrets } from '@statter/config';
import { isSelfHosted, parseWorkerRegion } from '@statter/utils';
import { Logger, ValidationPipe } from '@nestjs/common';
import { NestFactory } from '@nestjs/core';
import { NestExpressApplication } from '@nestjs/platform-express';
import * as dotenv from 'dotenv';
import { AppModule } from './app.module';

dotenv.config();

/**
 * A 200-job batch exceeds Express's 100kb default, and the scheduler reads the 413 as
 * a 4xx bug: it drops the whole page instead of retrying.
 */
const JSON_BODY_LIMIT = '10mb';

async function bootstrap() {
  // Fail fast on an unknown WORKER_REGION, before the app binds a port.
  const region = parseWorkerRegion(process.env['WORKER_REGION']);

  if (isSelfHosted()) {
    validateSecrets([{ name: 'INTERNAL_API_KEY', value: process.env['INTERNAL_API_KEY'], minLength: 32 }]);
  }

  const app = await NestFactory.create<NestExpressApplication>(AppModule, { bodyParser: false });

  // Replaces the default 100kb parser rather than stacking behind it.
  app.useBodyParser('json', { limit: JSON_BODY_LIMIT });

  app.useGlobalPipes(
    new ValidationPipe({ whitelist: true, transform: true, forbidNonWhitelisted: false })
  );
  app.enableShutdownHooks();

  const port = Number(process.env['WORKER_PORT'] ?? 4100);

  await app.listen(port);
  Logger.log(`Worker for region="${region}" is listening on :${port}`);
}

void bootstrap();
