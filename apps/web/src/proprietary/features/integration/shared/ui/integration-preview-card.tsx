// SPDX-License-Identifier: LicenseRef-Statter-Proprietary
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
 * The right-hand column of every integration dialog: the scene on top, then
 * what will happen in words — the same frame as the monitor, incident,
 * maintenance and alerting previews.
 */
const IntegrationPreviewCard = ({
  scene,
  badge,
  title,
  subtitle,
  children,
}: {
  scene: ReactNode;
  badge?: ReactNode;
  title: string;
  subtitle?: ReactNode;
  children: ReactNode;
}) => (
  <aside
    aria-label="Preview"
    className="relative isolate flex flex-col self-start overflow-hidden rounded-xl border border-border bg-muted/30"
  >
    <div className="relative">
      <div
        aria-hidden
        className="pointer-events-none absolute inset-0 -z-10 bg-[radial-gradient(ellipse_70%_70%_at_50%_45%,var(--background),transparent_80%)]"
      />
      {scene}
      {badge ? (
        <div className="absolute top-3 left-3 flex items-center gap-1.5">{badge}</div>
      ) : null}
    </div>

    <div className="flex flex-col gap-3 border-t border-border bg-background/80 p-4">
      <div className="min-w-0">
        <p className="truncate text-sm font-medium text-foreground">{title}</p>
        {subtitle ? <p className="line-clamp-2 text-xs text-muted-foreground">{subtitle}</p> : null}
      </div>
      <ul className="flex flex-col gap-1.5">{children}</ul>
    </div>
  </aside>
);

/** A chip that sits on top of the scene. */
const PreviewBadge = ({ children }: { children: ReactNode }) => (
  <span className="inline-flex h-6 items-center gap-1.5 rounded-md bg-background px-2 text-xs font-medium text-muted-foreground ring-1 ring-border">
    {children}
  </span>
);

/** A titled group of fields with one sentence on what it controls. */
const FormSection = ({
  step,
  title,
  description,
  children,
}: {
  step?: number;
  title: string;
  description?: ReactNode;
  children: ReactNode;
}) => (
  <section className="flex flex-col gap-3">
    <div className="flex min-w-0 items-start gap-2.5">
      {step ? (
        <span className="mt-px flex size-5 shrink-0 items-center justify-center rounded-full bg-muted text-[11px] font-medium text-muted-foreground tabular-nums">
          {step}
        </span>
      ) : null}
      <div className="min-w-0">
        <h3 className="text-sm font-medium text-foreground">{title}</h3>
        {description ? <p className="text-xs text-muted-foreground">{description}</p> : null}
      </div>
    </div>
    <div className={cn('flex flex-col gap-3', step && 'sm:pl-7.5')}>{children}</div>
  </section>
);

/** The red line under a field, tied to it with `aria-describedby`. */
const FieldError = ({ id, children }: { id: string; children: ReactNode }) =>
  children ? (
    <p id={id} role="alert" className="text-xs text-destructive">
      {children}
    </p>
  ) : null;

/** An amber note inside a form — a consequence the user should read before saving. */
const FormNotice = ({ icon: Icon, children }: { icon: LucideIcon; children: ReactNode }) => (
  <p className="flex items-start gap-2 rounded-lg border border-amber-500/30 bg-amber-500/10 px-3 py-2 text-xs text-amber-700 dark:text-amber-400">
    <Icon className="mt-0.5 size-3.5 shrink-0" aria-hidden />
    <span>{children}</span>
  </p>
);

/** A switch row: what it does on the left, the control on the right. */
const SwitchRow = ({
  title,
  description,
  control,
}: {
  title: string;
  description?: ReactNode;
  control: ReactNode;
}) => (
  <label className="flex items-center justify-between gap-4 text-sm">
    <span className="min-w-0">
      <span className="block font-medium text-foreground">{title}</span>
      {description ? (
        <span className="block text-xs text-muted-foreground">{description}</span>
      ) : null}
    </span>
    {control}
  </label>
);

export {
  FieldError,
  FormNotice,
  FormSection,
  IntegrationPreviewCard,
  PreviewBadge,
  PreviewRow,
  SwitchRow,
};
