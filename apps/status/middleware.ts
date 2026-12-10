import { NextResponse, type NextRequest } from 'next/server';
import { ENV_CONFIG, STATUS_PAGE_APP_HOSTNAMES } from '@/lib/config/env';

/** Strips port and trailing dot so a Host header can be compared directly. */
const normalizeHost = (value: string): string =>
  value.trim().toLowerCase().replace(/:\d+$/, '').replace(/\.$/, '');

const isOwnHost = (host: string): boolean =>
  STATUS_PAGE_APP_HOSTNAMES.some((known) => host === known || host.endsWith(`.${known}`));

/**
 * Serves customer-owned domains.
 *
 * A request arriving on a hostname that is not one of ours can only be a
 * status page on a custom domain, so the host is resolved to a slug and the
 * request is rewritten onto the normal `/status/<slug>` route. Everything else
 * passes straight through.
 *
 * Unresolvable hosts fall through rather than 404ing, so a misconfigured
 * proxy in front of the app cannot take the whole host offline.
 */
export async function middleware(request: NextRequest) {
  const host = normalizeHost(request.headers.get('host') ?? '');

  if (!host || isOwnHost(host)) {
    return NextResponse.next();
  }

  // Already rewritten (or a nested asset request) — don't rewrite twice.
  if (request.nextUrl.pathname.startsWith('/status/')) {
    return NextResponse.next();
  }

  const forwardedFor = request.headers.get('x-forwarded-for');

  try {
    const response = await fetch(
      `${ENV_CONFIG.SERVER_API_URL}/public/status-pages/resolve?domain=${encodeURIComponent(host)}`,
      {
        headers: {
          accept: 'application/json',
          ...(forwardedFor ? { 'x-forwarded-for': forwardedFor } : {}),
        },
      }
    );

    if (!response.ok) return NextResponse.next();

    const { slug } = (await response.json()) as { slug?: string };
    if (!slug) return NextResponse.next();

    const url = request.nextUrl.clone();
    url.pathname = `/status/${slug}${request.nextUrl.pathname === '/' ? '' : request.nextUrl.pathname}`;

    return NextResponse.rewrite(url);
  } catch {
    return NextResponse.next();
  }
}

export const config = {
  // Skip Next internals and ordinary static assets. `.rss` and `.svg` are
  // deliberately NOT excluded so the feed and badge routes still get rewritten
  // onto `/status/<slug>/…` when served from a custom domain.
  matcher: [
    '/((?!api|_next/static|_next/image|favicon.ico|.*\\.(?:png|jpg|jpeg|gif|webp|ico|css|js|woff2?|map|txt|json)$).*)',
  ],
};
