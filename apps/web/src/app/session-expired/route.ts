import { NextResponse, type NextRequest } from 'next/server';
import { AUTH_COOKIE_NAME, ROUTES } from '@/shared/config';

/**
 * Where a server component lands when the API rejects its access token (the cookie is present
 * but no longer valid, e.g. after the JWT secret changed). A server component cannot clear
 * cookies, and sending the user straight to /sign-in would bounce back to / because the proxy
 * still sees a session, so the cookies are dropped here first.
 */
export function GET(request: NextRequest): NextResponse {
  const response = NextResponse.redirect(new URL(ROUTES.SIGN_IN, request.url));
  response.cookies.delete(AUTH_COOKIE_NAME.ACCESS_TOKEN);
  response.cookies.delete(AUTH_COOKIE_NAME.REFRESH_TOKEN);

  return response;
}
