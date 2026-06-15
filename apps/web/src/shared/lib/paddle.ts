import { initializePaddle, type Paddle } from '@paddle/paddle-js';
import { ENV_CONFIG } from '@/shared/config';

let paddlePromise: Promise<Paddle | undefined> | null = null;

const getPaddleClient = (): Promise<Paddle | undefined> => {
  if (!paddlePromise) {
    paddlePromise = initializePaddle({
      token: ENV_CONFIG.PADDLE_CLIENT_TOKEN,
      environment: ENV_CONFIG.PADDLE_ENVIRONMENT,
    });
  }

  return paddlePromise;
};

export { getPaddleClient };
