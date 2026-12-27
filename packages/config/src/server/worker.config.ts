import { registerAs } from '@nestjs/config';
import { parseWorkerEndpoints, parseWorkerRegion } from '@statter/utils';

export default registerAs('worker', () => ({
  region: parseWorkerRegion(process.env['WORKER_REGION']),
  port: Number(process.env['WORKER_PORT'] ?? 4100),
  apiBaseUrl: process.env['WORKER_API_BASE_URL'] ?? 'http://localhost:4000/api',
  concurrency: Number(process.env['WORKER_CONCURRENCY'] ?? 10),
  endpoints: parseWorkerEndpoints(process.env['WORKER_ENDPOINTS']),
  allowPrivateTargets: process.env['WORKER_ALLOW_PRIVATE_TARGETS'] === 'true',
}));
