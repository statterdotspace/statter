import { NextResponse } from 'next/server';
import { ENV_CONFIG } from '@/lib/config/env';

// Status changes constantly, so the feed must never be served from a stale
// framework cache.
export const dynamic = 'force-dynamic';

interface RouteContext {
  params: Promise<{ slug: string }>;
}

/**
 * Serves the incident RSS feed on the public status host (and, via the
 * middleware rewrite, on custom domains) by proxying the API's feed.
 *
 * Keeping the feed on this origin is the point: it lets customers embed
 * `status.acme.com/feed.rss` rather than a raw API URL. The feed itself is
 * built and access-checked by the API.
 */
export async function GET(request: Request, { params }: RouteContext) {
  const { slug } = await params;
  const forwardedFor = request.headers.get('x-forwarded-for');

  const upstream = await fetch(
    `${ENV_CONFIG.SERVER_API_URL}/public/status-pages/${encodeURIComponent(slug)}/feed.rss`,
    {
      headers: {
        accept: 'application/rss+xml',
        ...(forwardedFor ? { 'x-forwarded-for': forwardedFor } : {}),
      },
      cache: 'no-store',
    }
  );

  if (!upstream.ok) {
    return new NextResponse('Status page feed not found', { status: upstream.status });
  }

  return new NextResponse(await upstream.text(), {
    status: 200,
    headers: {
      'content-type': 'application/rss+xml; charset=utf-8',
      'cache-control': 'public, max-age=60',
    },
  });
}
