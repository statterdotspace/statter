import { NextResponse, type NextRequest } from 'next/server';
import { AUTH_COOKIE_NAME, ENV_CONFIG, ROUTES } from '@/shared/config';

const AUTH_ROUTES: string[] = [ROUTES.SIGN_IN, ROUTES.SIGN_UP];

/** Routes that must stay reachable without an authenticated session. */
const PUBLIC_ROUTES: string[] = [...AUTH_ROUTES, ROUTES.SESSION_EXPIRED, '/invites'];

const matchesRoute = (pathname: string, routes: string[]): boolean =>
  routes.some((route) => pathname === route || pathname.startsWith(`${route}/`));

const redirectTo = (request: NextRequest, path: string): NextResponse =>
  NextResponse.redirect(new URL(path, request.url));

/**
 * Server-side auth guard.
 *
 * A request without either token cookie never reaches a protected route, so the
 * server components can assume a session exists and fetch data without their
 * own try/catch. When only the refresh cookie is left — the access token has
 * expired — the session is renewed here before the page renders: a server
 * component cannot set cookies itself, so the axios response interceptor can
 * only refresh in the browser.
 */
export async function proxy(request: NextRequest): Promise<NextResponse> {
  const { pathname } = request.nextUrl;

  const hasAccessToken = request.cookies.has(AUTH_COOKIE_NAME.ACCESS_TOKEN);
  const hasRefreshToken = request.cookies.has(AUTH_COOKIE_NAME.REFRESH_TOKEN);
  const hasSession = hasAccessToken || hasRefreshToken;

  // Already signed in — keep users off the auth pages.
  if (hasSession && matchesRoute(pathname, AUTH_ROUTES)) {
    return redirectTo(request, '/');
  }

  if (matchesRoute(pathname, PUBLIC_ROUTES)) {
    return NextResponse.next();
  }

  // Protected route reached without any token — send to sign-in.
  if (!hasSession) {
    return redirectTo(request, ROUTES.SIGN_IN);
  }

  if (!hasAccessToken) {
    return renewSession(request);
  }

  return NextResponse.next();
}

/** Exchanges the refresh cookie for a fresh token pair and forwards it onward. */
const renewSession = async (request: NextRequest): Promise<NextResponse> => {
  const refreshToken = request.cookies.get(AUTH_COOKIE_NAME.REFRESH_TOKEN)?.value ?? '';

  let apiResponse: Response;
  try {
    const forwardedFor = request.headers.get('x-forwarded-for');

    apiResponse = await fetch(`${ENV_CONFIG.SERVER_API_URL}/auth/refresh`, {
      method: 'POST',
      headers: {
        cookie: `${AUTH_COOKIE_NAME.REFRESH_TOKEN}=${refreshToken}`,
        ...(forwardedFor ? { 'x-forwarded-for': forwardedFor } : {}),
      },
    });
  } catch {
    return signOut(request);
  }

  if (!apiResponse.ok) {
    return signOut(request);
  }

  const rotatedCookies = apiResponse.headers.getSetCookie();
  const accessToken = readCookie(rotatedCookies, AUTH_COOKIE_NAME.ACCESS_TOKEN);
  const newRefreshToken = readCookie(rotatedCookies, AUTH_COOKIE_NAME.REFRESH_TOKEN);

  if (!accessToken) {
    return signOut(request);
  }

  const response = NextResponse.next({
    request: {
      headers: withCookies(request, {
        [AUTH_COOKIE_NAME.ACCESS_TOKEN]: accessToken,
        [AUTH_COOKIE_NAME.REFRESH_TOKEN]: newRefreshToken,
      }),
    },
  });

  rotatedCookies.forEach((cookie) => response.headers.append('set-cookie', cookie));

  return response;
};

const signOut = (request: NextRequest): NextResponse => {
  const response = redirectTo(request, ROUTES.SIGN_IN);
  response.cookies.delete(AUTH_COOKIE_NAME.ACCESS_TOKEN);
  response.cookies.delete(AUTH_COOKIE_NAME.REFRESH_TOKEN);

  return response;
};

const readCookie = (setCookies: string[], name: string): string | undefined =>
  setCookies
    .find((cookie) => cookie.startsWith(`${name}=`))
    ?.slice(name.length + 1)
    .split(';')[0];

const withCookies = (
  request: NextRequest,
  overrides: Record<string, string | undefined>
): Headers => {
  const jar = new Map(request.cookies.getAll().map(({ name, value }) => [name, value]));

  for (const [name, value] of Object.entries(overrides)) {
    if (value) jar.set(name, value);
  }

  const headers = new Headers(request.headers);
  headers.set('cookie', [...jar].map(([name, value]) => `${name}=${value}`).join('; '));

  return headers;
};

export const config = {
  // Skip Next internals and static assets; guard everything else.
  matcher: [
    '/((?!api|_next/static|_next/image|favicon.ico|.*\\.(?:png|jpg|jpeg|gif|webp|ico|css|js|woff2?|map|txt|json)$).*)',
  ],
};
