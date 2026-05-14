import { registerAs } from '@nestjs/config';

export default registerAs('paddle', () => ({
  apiKey: process.env['PADDLE_API_KEY'] ?? '',
  webhookSecret: process.env['PADDLE_WEBHOOK_SECRET'] ?? '',
  environment: (process.env['PADDLE_ENVIRONMENT'] ?? 'sandbox') as 'sandbox' | 'production',
  priceIds: {
    pro: process.env['PADDLE_PRICE_ID_PRO'] ?? '',
    business: process.env['PADDLE_PRICE_ID_BUSINESS'] ?? '',
  },
}));
