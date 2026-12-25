'use client';

import type { ReactNode } from 'react';
import type { LucideIcon } from 'lucide-react';
import { cn } from '@/shared/lib/utils';

/** One line of the preview: a small icon tile and a sentence. */
const PreviewRow = ({
  icon: Icon,
  tone = 'default',
  children,
}: {
  icon: LucideIcon;
  tone?: 'default' | 'warning';
  children: ReactNode;
}) => (
  <li className="flex items-start gap-2.5 text-xs leading-relaxed text-muted-foreground">
    <span
      className={cn(
        'mt-px flex size-5 shrink-0 items-center justify-center rounded-md',
        tone === 'warning'
          ? 'bg-amber-500/15 text-amber-600 dark:text-amber-400'
          : 'bg-muted text-muted-foreground'
      )}
    >
      <Icon className="size-3" aria-hidden />
    </span>
    <span className="min-w-0 pt-0.5">{children}</span>
  </li>
);

/**
 * The right-hand column of every alerting dialog: the scene on top, then the
 * name and what will happen in words — the same frame as the monitor,
 * incident and maintenance previews.
 */
const AlertingPreviewCard = ({
  scene,
  badges,
  title,
  placeholder,
  subtitle,
  children,
}: {
  scene: ReactNode;
  badges?: ReactNode;
  title: string;
  placeholder: string;
  subtitle?: ReactNode;
  children: ReactNode;
}) => (
  <div className="relative isolate flex flex-col overflow-hidden rounded-xl border border-border bg-muted/30">
    <div className="relative">
      <div
        aria-hidden
        className="pointer-events-none absolute inset-0 -z-10 bg-[radial-gradient(ellipse_70%_70%_at_50%_45%,var(--background),transparent_80%)]"
      />
      {scene}
      {badges ? (
        <div className="absolute top-3 left-3 flex items-center gap-1.5">{badges}</div>
      ) : null}
    </div>

    <div className="flex flex-col gap-3 border-t border-border bg-background/80 p-4">
      <div className="min-w-0">
        <p
          className={cn(
            'truncate text-sm font-medium',
            title ? 'text-foreground' : 'text-muted-foreground'
          )}
        >
          {title || placeholder}
        </p>
        {subtitle ? <p className="line-clamp-2 text-xs text-muted-foreground">{subtitle}</p> : null}
      </div>
      <ul className="flex flex-col gap-1.5">{children}</ul>
    </div>
  </div>
);

/** A chip that sits on top of the scene. */
const PreviewBadge = ({ children }: { children: ReactNode }) => (
  <span className="inline-flex h-6 items-center gap-1.5 rounded-md bg-background px-2 text-xs font-medium text-muted-foreground ring-1 ring-border">
    {children}
  </span>
);

export { AlertingPreviewCard, PreviewBadge, PreviewRow };
