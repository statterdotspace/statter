'use client';

import { useState } from 'react';
import { Globe } from 'lucide-react';
import { cn } from '@/shared/lib/utils';

interface SitePreviewProps {
  /** Raw target to preview — a full URL (http monitors) or a bare host/hostname (tcp/dns/ssl/ping). */
  target?: string | null;
  className?: string;
}

interface ParsedTarget {
  href: string;
  hostname: string;
  path: string;
}

const parseTarget = (raw?: string | null): ParsedTarget | null => {
  if (!raw) return null;

  const trimmed = raw.trim();
  if (!trimmed) return null;

  const withProtocol = /^https?:\/\//i.test(trimmed) ? trimmed : `https://${trimmed}`;

  try {
    const url = new URL(withProtocol);
    if (!url.hostname.includes('.')) return null;

    const path = `${url.pathname}${url.search}`.replace(/\/$/, '');

    return {
      href: url.href,
      hostname: url.hostname.replace(/^www\./, ''),
      path: path && path !== '/' ? path : '',
    };
  } catch {
    return null;
  }
};

const SitePreview = ({ target, className }: SitePreviewProps) => {
  const [faviconFailed, setFaviconFailed] = useState(false);
  const parsed = parseTarget(target);

  return (
    <div
      className={cn(
        'flex flex-col overflow-hidden rounded-xl border bg-muted/40',
        className
      )}
    >
      {/* Fake browser chrome */}
      <div className="flex items-center gap-2 border-b bg-background/60 px-3 py-2">
        <div className="flex gap-1.5">
          <span className="size-2 rounded-full bg-muted-foreground/25" />
          <span className="size-2 rounded-full bg-muted-foreground/25" />
          <span className="size-2 rounded-full bg-muted-foreground/25" />
        </div>
        <div className="flex min-w-0 flex-1 items-center rounded-md bg-muted px-2 py-1">
          <span className="truncate text-xs text-muted-foreground">
            {parsed ? parsed.hostname : 'preview'}
          </span>
        </div>
      </div>

      {/* Body */}
      <div className="flex min-h-28 flex-col items-center justify-center gap-2 px-4 py-5 text-center">
        {parsed ? (
          <>
            {faviconFailed ? (
              <span className="flex size-10 items-center justify-center rounded-lg bg-muted">
                <Globe className="size-5 text-muted-foreground" />
              </span>
            ) : (
              // eslint-disable-next-line @next/next/no-img-element
              <img
                src={`https://www.google.com/s2/favicons?domain=${parsed.hostname}&sz=64`}
                alt=""
                width={40}
                height={40}
                className="size-10 rounded-lg bg-background object-contain p-1 ring-1 ring-foreground/10"
                onError={() => setFaviconFailed(true)}
              />
            )}
            <div className="min-w-0">
              <p className="truncate text-sm font-medium">{parsed.hostname}</p>
              {parsed.path ? (
                <p className="truncate text-xs text-muted-foreground">{parsed.path}</p>
              ) : null}
            </div>
          </>
        ) : (
          <>
            <span className="flex size-10 items-center justify-center rounded-lg bg-muted">
              <Globe className="size-5 text-muted-foreground/60" />
            </span>
            <p className="text-xs text-muted-foreground">Enter a target to generate a preview</p>
          </>
        )}
      </div>
    </div>
  );
};

export { SitePreview };
