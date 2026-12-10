import { NextResponse } from 'next/server';
import { ENV_CONFIG } from '@/lib/config/env';

export const dynamic = 'force-dynamic';

const forwardedForHeader = (request: Request): Record<string, string> => {
  const forwardedFor = request.headers.get('x-forwarded-for');
  return forwardedFor ? { 'x-forwarded-for': forwardedFor } : {};
};

interface RouteContext {
  params: Promise<{ slug: string }>;
}

/**
 * Proxies the SVG status badge onto the public host so it can be embedded as
 * `status.acme.com/badge.svg`. Query params (e.g. `?label=`) are forwarded so a
 * custom label still works. The badge is deliberately readable without the
 * page's password — a README badge carries only the headline status.
 */
export async function GET(request: Request, { params }: RouteContext) {
  const { slug } = await params;
  const search = new URL(request.url).search;

  const upstream = await fetch(
    `${ENV_CONFIG.SERVER_API_URL}/public/status-pages/${encodeURIComponent(slug)}/badge.svg${search}`,
    {
      headers: {
        accept: 'image/svg+xml',
        ...forwardedForHeader(request),
      },
      cache: 'no-store',
    }
  );

  if (!upstream.ok) {
    return new NextResponse('Status badge not found', { status: upstream.status });
  }

  return new NextResponse(await upstream.text(), {
    status: 200,
    headers: {
      'content-type': 'image/svg+xml; charset=utf-8',
      'cache-control': 'public, max-age=60',
    },
  });
}
