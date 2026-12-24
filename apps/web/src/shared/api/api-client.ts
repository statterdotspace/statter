import axios, { type AxiosError, type AxiosInstance, type InternalAxiosRequestConfig } from 'axios';
import { ENV_CONFIG, ROUTES, WORKSPACE_COOKIE_NAME } from '@/shared/config';
import { getCookieValue } from '@/shared/lib/utils';

const REFRESH_PATH = '/auth/refresh';

/** Workspace-scoped client: every request carries the active workspace header. */
const axiosWithToken = axios.create({
  baseURL: ENV_CONFIG.API_URL,
  withCredentials: true,
});

/** Plain client for endpoints that are not workspace-scoped (auth, users). */
const axiosDefault = axios.create({
  baseURL: ENV_CONFIG.API_URL,
  withCredentials: true,
});

axiosWithToken.interceptors.request.use(async (config: InternalAxiosRequestConfig) => {
  if (typeof window === 'undefined') {
    // Server components have no ambient cookie jar — forward the incoming one.
    const { cookies, headers } = await import('next/headers');

    const incoming = await headers();
    config.baseURL = ENV_CONFIG.SERVER_API_URL;
    const cookieHeader = incoming.get('cookie');
    const forwardedFor = incoming.get('x-forwarded-for');
    const workspaceId = (await cookies()).get(WORKSPACE_COOKIE_NAME)?.value;

    if (cookieHeader) {
      config.headers.set('Cookie', cookieHeader);
    }

    // Keeps per-client rate limits on the API meaningful: without it every SSR call shares this server's IP.
    if (forwardedFor) {
      config.headers.set('X-Forwarded-For', forwardedFor);
    }

    if (workspaceId) {
      config.headers.set('x-workspace-id', workspaceId);
    }
  } else {
    const workspaceId = getCookieValue(document.cookie, WORKSPACE_COOKIE_NAME);

    if (workspaceId) {
      config.headers.set('x-workspace-id', workspaceId);
    }
  }

  return config;
});

axiosDefault.interceptors.request.use(async (config: InternalAxiosRequestConfig) => {
  if (typeof window === 'undefined') {
    const { headers } = await import('next/headers');
    const incoming = await headers();
    config.baseURL = ENV_CONFIG.SERVER_API_URL;
    const cookieHeader = incoming.get('cookie');
    const forwardedFor = incoming.get('x-forwarded-for');

    if (cookieHeader) {
      config.headers.set('Cookie', cookieHeader);
    }

    if (forwardedFor) {
      config.headers.set('X-Forwarded-For', forwardedFor);
    }
  }

  return config;
});

/**
 * Refreshes the auth cookies through a bare axios instance (no interceptors),
 * so a failing refresh can never recurse. Parallel 401s share one in-flight call.
 */
const createTokenRefresher = () => {
  const client = axios.create({
    baseURL: ENV_CONFIG.API_URL,
    withCredentials: true,
  });

  let inFlight: Promise<void> | null = null;

  return () => {
    inFlight ??= client
      .post(REFRESH_PATH)
      .then(() => undefined)
      .finally(() => {
        inFlight = null;
      });

    return inFlight;
  };
};

const getNewTokens = createTokenRefresher();

type RetriableRequest = InternalAxiosRequestConfig & { _isRetry?: boolean };

const attachAuthRefresh = (instance: AxiosInstance): void => {
  instance.interceptors.response.use(
    (response) => response,
    async (error: AxiosError) => {
      const originalRequest = error.config as RetriableRequest | undefined;
      const url = originalRequest?.url ?? '';

      const isExpiredSession = error.response?.status === 401 && !url.includes('/auth/');

      // The proxy renews an expired session before a page renders, so a 401 that still reaches a
      // server component means the access token itself is invalid: drop the session.
      if (typeof window === 'undefined' && isExpiredSession) {
        const { redirect } = await import('next/navigation');
        redirect(ROUTES.SESSION_EXPIRED);
      }

      const shouldRefresh =
        typeof window !== 'undefined' &&
        isExpiredSession &&
        !!originalRequest &&
        !originalRequest._isRetry;

      if (!shouldRefresh) {
        return Promise.reject(error);
      }

      originalRequest._isRetry = true;

      try {
        await getNewTokens();

        return await instance(originalRequest);
      } catch (err) {
        window.location.assign(ROUTES.SIGN_IN);

        return Promise.reject(err);
      }
    }
  );
};

attachAuthRefresh(axiosWithToken);
attachAuthRefresh(axiosDefault);

export { axiosWithToken, axiosDefault, axiosWithToken as apiClient, axiosDefault as apiDefault };
