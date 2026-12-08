import { registerAs } from '@nestjs/config';

export default registerAs('monitorSecrets', () => ({
  key: process.env['MONITOR_SECRETS_KEY'],
}));
