import axios from 'axios';
import { ENV_CONFIG } from '@/lib/config/env';

/**
 * Public status pages have no session and no workspace, so a single
 * credentialed-but-workspace-free client is all they need. `withCredentials`
 * stays on so the password-unlock cookie is sent back on later requests.
 */
const apiDefault = axios.create({
  baseURL: ENV_CONFIG.API_URL,
  withCredentials: true,
});

/** Server-side calls would otherwise all arrive from this app's IP and share one API rate limit. */
apiDefault.interceptors.request.use(async (config) => {
  if (typeof window === 'undefined') {
    config.baseURL = ENV_CONFIG.SERVER_API_URL;
    const { headers } = await import('next/headers');
    const forwardedFor = (await headers()).get('x-forwarded-for');

    if (forwardedFor) {
      config.headers.set('X-Forwarded-For', forwardedFor);
    }
  }

  return config;
});

export { apiDefault };
