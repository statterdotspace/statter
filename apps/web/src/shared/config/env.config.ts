const API_URL =
  process.env.NEXT_PUBLIC_API_URL ?? process.env.API_URL ?? 'http://localhost:4000/api';
const API_ORIGIN = API_URL.replace(/\/api\/?$/, '');
// Server-only (not NEXT_PUBLIC, so never shipped to the browser): the API's address inside the
// docker network. Lets SSR bypass the public proxy, which would overwrite X-Forwarded-For.
const SERVER_API_URL = process.env.INTERNAL_API_URL ?? API_URL;
const GOOGLE_AUTH_URL = `${API_URL}/auth/google`;
const GITHUB_AUTH_URL = `${API_URL}/auth/github`;
const PADDLE_CLIENT_TOKEN = process.env.NEXT_PUBLIC_PADDLE_CLIENT_TOKEN ?? '';
const PADDLE_ENVIRONMENT =
  (process.env.NEXT_PUBLIC_PADDLE_ENVIRONMENT as 'sandbox' | 'production' | undefined) ??
  'sandbox';

export const ENV_CONFIG = {
  API_URL,
  API_ORIGIN,
  SERVER_API_URL,
  GOOGLE_AUTH_URL,
  GITHUB_AUTH_URL,
  PADDLE_CLIENT_TOKEN,
  PADDLE_ENVIRONMENT,
};
