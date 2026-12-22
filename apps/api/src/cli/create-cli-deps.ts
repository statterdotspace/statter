import { randomBytes } from 'node:crypto';
import { ConfigModule, ConfigService } from '@nestjs/config';
import { NestFactory } from '@nestjs/core';
import { serverConfig } from '@statter/config';
import * as database from '@statter/database';
import { DataSource, getMetadataArgsStorage, type DataSourceOptions } from 'typeorm';
import { createMailTransport } from '../core/modules/mailer/transports/create-mail-transport';
import { LicenseServerClient } from '../license/lib/license-server.client';
import type { CliDatabase, CliDeps } from './cli.types';

const GENERATED_PASSWORD_BYTES = 16;

// A bare ConfigModule context: unlike AppModule it starts no cron, listeners or bootstrap tasks.
const loadConfig = async (): Promise<ConfigService> => {
  const app = await NestFactory.createApplicationContext(
    ConfigModule.forRoot({ isGlobal: true, load: serverConfig }),
    { logger: false }
  );
  return app.get(ConfigService);
};

const openDatabase = async (config: ConfigService): Promise<CliDatabase> => {
  const tables = new Set(getMetadataArgsStorage().tables.map((table) => table.target));
  const entities = Object.values(database).filter(
    (exported) => typeof exported === 'function' && tables.has(exported)
  ) as DataSourceOptions['entities'];

  const dataSource = new DataSource({
    type: 'postgres',
    host: config.getOrThrow('database.host'),
    port: config.getOrThrow('database.port'),
    username: config.getOrThrow('database.username'),
    password: config.getOrThrow('database.password'),
    database: config.getOrThrow('database.database'),
    entities,
    // Schema changes belong to the API's start-up, never to an operator command.
    synchronize: false,
    migrationsRun: false,
  });
  await dataSource.initialize();

  return {
    users: dataSource.getRepository(database.UserOrm),
    licenses: dataSource.getRepository(database.InstanceLicenseOrm),
    close: () => dataSource.destroy(),
  };
};

export const createCliDeps = (): CliDeps => ({
  env: process.env,
  now: () => new Date(),
  loadConfig,
  createMailTransport,
  openDatabase,
  licenseServer: new LicenseServerClient(),
  generatePassword: () => randomBytes(GENERATED_PASSWORD_BYTES).toString('hex'),
});
