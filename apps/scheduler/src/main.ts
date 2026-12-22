import { validateSecrets, checkBase64Key } from '@statter/config';
import { isSelfHosted } from '@statter/utils';
import { Logger } from '@nestjs/common';
import { NestFactory } from '@nestjs/core';
import * as dotenv from 'dotenv';
import { AppModule } from './app.module';

dotenv.config();

async function bootstrap() {
  if (isSelfHosted()) {
    validateSecrets([
      { name: 'INTERNAL_API_KEY', value: process.env['INTERNAL_API_KEY'], minLength: 32 },
      // Decrypts the stored license token: a wrong key would read as a lost license.
      {
        name: 'MONITOR_SECRETS_KEY',
        value: process.env['MONITOR_SECRETS_KEY'],
        validate: (value) => checkBase64Key(value, 32),
      },
    ]);
  }

  const app = await NestFactory.createApplicationContext(AppModule);

  app.enableShutdownHooks();
  Logger.log('Scheduler service is running');
}

void bootstrap();
