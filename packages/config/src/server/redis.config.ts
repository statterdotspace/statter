import { registerAs } from '@nestjs/config';

// redis://[:password@]host:6379[/db]; rediss:// for TLS (the certificate is verified).
export default registerAs('redis', () => ({
  url: process.env['REDIS_URL'] ?? 'redis://localhost:6379',
  keyPrefix: process.env['REDIS_KEY_PREFIX'] ?? 'statter:',
}));
