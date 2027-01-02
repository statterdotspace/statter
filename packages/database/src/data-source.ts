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
  host: process.env['DB_HOST'],
  port: Number(process.env['DB_PORT'] ?? 5432),
  username: process.env['DB_USER'],
  password: process.env['DB_PASSWORD'],
  database: process.env['DB_NAME'],
  entities: ormEntities,
  migrations: [join(__dirname, 'migrations/*.{ts,js}')],
});
