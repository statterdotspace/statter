import { NextResponse, type NextRequest } from 'next/server';
import { AUTH_COOKIE_NAME, ROUTES } from '@/shared/config';

const AUTH_ROUTES: string[] = [ROUTES.SIGN_IN, ROUTES.SIGN_UP];

/** Routes that must stay reachable without an authenticated session. */
const PUBLIC_ROUTES: string[] = [...AUTH_ROUTES, '/invites'];

const matchesRoute = (pathname: string, routes: string[]): boolean =>
  routes.some((route) => pathname === route || pathname.startsWith(`${route}/`));

/**
 * Server-side auth guard.
 *
 * The dashboard pages and layout used to fetch the workspace list only to
 * discover, via a 401, that there was no session — and redirect to sign-in.
 * That check now lives here: a request without either token cookie never
 * reaches a protected route, so the server components can assume a session
 * exists and fetch data without their own try/catch.
 *
 * Only cookie *presence* is checked, not validity — an expired token is left
 * for the API to reject, exactly as before.
 */
export function middleware(request: NextRequest) {
  const { pathname } = request.nextUrl;

  const hasAccessToken = request.cookies.has(AUTH_COOKIE_NAME.ACCESS_TOKEN);
  const hasRefreshToken = request.cookies.has(AUTH_COOKIE_NAME.REFRESH_TOKEN);
  const isAuthenticated = hasAccessToken || hasRefreshToken;

  // Already signed in — keep users off the auth pages.
  if (isAuthenticated && matchesRoute(pathname, AUTH_ROUTES)) {
    return NextResponse.redirect(new URL('/', request.url));
  }

  // Protected route reached without any token — send to sign-in.
  if (!isAuthenticated && !matchesRoute(pathname, PUBLIC_ROUTES)) {
    return NextResponse.redirect(new URL(ROUTES.SIGN_IN, request.url));
  }

  return NextResponse.next();
}

export const config = {
  // Skip Next internals and static assets; guard everything else.
  matcher: [
    '/((?!api|_next/static|_next/image|favicon.ico|.*\\.(?:png|jpg|jpeg|gif|webp|ico|css|js|woff2?|map|txt|json)$).*)',
  ],
};
