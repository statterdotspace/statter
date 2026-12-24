import 'reflect-metadata';
import { join } from 'path';
import { config as loadEnv } from 'dotenv';
import { DataSource, type DataSourceOptions } from 'typeorm';
import * as entities from './entities';

// The API service holds the canonical DB connection settings.
loadEnv({ path: join(__dirname, '../../../apps/api/.env') });

// Keep only entity classes; the barrel also re-exports enums (plain objects).
const ormEntities = Object.values(entities).filter(
  (exported) => typeof exported === 'function'
) as DataSourceOptions['entities'];

export const AppDataSource = new DataSource({
  type: 'postgres',
  url: process.env['DATABASE_URL'],
  entities: ormEntities,
  migrations: [join(__dirname, 'migrations/*.{ts,js}')],
});
