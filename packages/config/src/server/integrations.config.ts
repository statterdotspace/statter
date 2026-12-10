import { registerAs } from '@nestjs/config';

export default registerAs('integrations', () => ({
  secretsKeys: process.env['INTEGRATION_SECRETS_KEYS'],
  webhookBaseUrl: process.env['INTEGRATION_WEBHOOK_BASE_URL'],
  callbackBaseUrl: process.env['INTEGRATION_CALLBACK_BASE_URL'],
}));
