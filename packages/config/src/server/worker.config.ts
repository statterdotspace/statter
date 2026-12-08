import { registerAs } from '@nestjs/config';

export default registerAs('worker', () => ({
  region: (process.env['WORKER_REGION'] ?? 'eu').trim().toLowerCase(),
  port: Number(process.env['WORKER_PORT'] ?? 4100),
  apiBaseUrl: process.env['WORKER_API_BASE_URL'] ?? 'http://localhost:4000/api',
  concurrency: Number(process.env['WORKER_CONCURRENCY'] ?? 10),
  endpoints: process.env['WORKER_ENDPOINTS'],
  allowPrivateTargets: process.env['WORKER_ALLOW_PRIVATE_TARGETS'] === 'true',
}));
