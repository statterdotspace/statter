const API_URL =
  process.env.NEXT_PUBLIC_API_URL ?? process.env.API_URL ?? 'http://localhost:4000/api';
const API_ORIGIN = API_URL.replace(/\/api\/?$/, '');
// Server-only: the API's address inside the docker network. Lets SSR bypass the public proxy,
// which would overwrite X-Forwarded-For.
const SERVER_API_URL = process.env.INTERNAL_API_URL ?? API_URL;

/**
 * Hostnames this app answers on itself (the shared status host). Anything else
 * reaching the app is a customer's custom status page domain and gets rewritten
 * by the middleware onto the matching `/status/<slug>` route.
 */
export const STATUS_PAGE_APP_HOSTNAMES = (
  process.env.NEXT_PUBLIC_APP_HOSTNAMES ?? 'localhost,status.statter.space'
)
  .split(',')
  .map((host) => host.trim().toLowerCase())
  .filter(Boolean);

export const ENV_CONFIG = {
  API_URL,
  API_ORIGIN,
  SERVER_API_URL,
};
