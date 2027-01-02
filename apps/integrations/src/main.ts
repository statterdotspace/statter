import { Logger } from '@nestjs/common';
import { NestFactory } from '@nestjs/core';
import { AppModule } from './app.module';

async function bootstrap() {
  const app = await NestFactory.create(AppModule, { logger: ['log', 'warn', 'error'] });
  app.setGlobalPrefix('api');
  const port = process.env['PORT'] ?? 4002;
  await app.listen(port);
  Logger.log(`Integrations service running on port ${port}`);
}

bootstrap();
