import 'dotenv/config';
import { Logger, ValidationPipe } from '@nestjs/common';
import { NestFactory } from '@nestjs/core';
import { NestExpressApplication } from '@nestjs/platform-express';
import cookieParser from 'cookie-parser';
import { ConfigService } from '@nestjs/config';
import { AppModule } from './app.module';
import { setupSwagger } from './core/swagger/setup-swagger';
import { validateEnvironment } from './core/lib/validate-environment';
import { trustProxyHops } from './core/lib/trust-proxy-hops';

async function bootstrap() {
  validateEnvironment();

  const app = await NestFactory.create<NestExpressApplication>(AppModule, { rawBody: true });

  app.disable('x-powered-by');

  const configService = app.get(ConfigService);
  const frontendUrl = configService.get<string>('app.frontendUrl') ?? 'http://localhost:3000';
  const port = Number(process.env['API_PORT'] ?? 4000);

  const proxyHops = trustProxyHops();
  if (proxyHops > 0) app.set('trust proxy', proxyHops);

  app.use(cookieParser());
  app.enableCors({ origin: frontendUrl, credentials: true });

  app.setGlobalPrefix('api');

  app.useGlobalPipes(
    new ValidationPipe({
      transform: true,
      whitelist: true,
      forbidNonWhitelisted: true,
      transformOptions: {
        enableImplicitConversion: true,
      },
    })
  );

  setupSwagger(app);

  await app.listen(port);
  Logger.log(`API server is running on http://localhost:${port}`);
  Logger.log(`Swagger UI available at http://localhost:${port}/docs`);
}

bootstrap();
