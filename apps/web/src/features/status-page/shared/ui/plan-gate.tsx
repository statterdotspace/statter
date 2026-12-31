'use client';

import type { ReactNode } from 'react';
import { useParams } from 'next/navigation';
import { Sparkles } from 'lucide-react';
import { buttonVariants } from '@statter/ui/components/button';
import { UpgradeLink, useDeploymentMode } from '@/entities/instance';
import { cn } from '@/shared/lib/utils';

interface PlanGateProps {
  plan: string | null;
  title: string;
  description: string;
  children?: ReactNode;
  preview?: ReactNode;
  className?: string;
  /**
   * `overlay` fades a whole section under a centred upgrade prompt; `inline`
   * keeps a single row readable but inert, with the upgrade action at its end.
   */
  variant?: 'overlay' | 'inline';
}

/** Preview a paid feature with an accessible upgrade action above it. */
const PlanGate = ({
  plan,
  title,
  description,
  children,
  preview,
  className,
  variant = 'overlay',
}: PlanGateProps) => {
  const { workspaceSlug } = useParams<{ workspaceSlug: string }>();
  const { isCloud } = useDeploymentMode();
  if (!plan) return <>{children}</>;

  const upgradeLabel = isCloud ? `Upgrade to ${plan}` : 'Enterprise license required';

  if (variant === 'inline') {
    return (
      <div className={cn('flex items-center gap-3', className)} title={description}>
        <div
          inert
          aria-hidden="true"
          className="pointer-events-none min-w-0 flex-1 opacity-60 select-none"
        >
          {preview ?? children}
        </div>
        <UpgradeLink
          workspaceSlug={workspaceSlug}
          className={cn(buttonVariants({ variant: 'outline' }), 'shrink-0 gap-1.5')}
        >
          <Sparkles className="size-3.5 text-primary" aria-hidden="true" />
          <span className="sr-only">{title}: </span>
          {upgradeLabel}
        </UpgradeLink>
      </div>
    );
  }

  return (
    <div
      className={cn('relative isolate grid overflow-hidden rounded-lg bg-background', className)}
    >
      <div
        inert
        aria-hidden="true"
        className="pointer-events-none col-start-1 row-start-1 select-none"
      >
        {preview ?? children}
      </div>
      <div className="absolute inset-0 bg-linear-to-t from-background from-60% to-background/50" />
      <div className="relative z-10 col-start-1 row-start-1 flex touch-pan-y items-center justify-center px-5 py-8">
        <div className="flex w-full max-w-sm flex-col items-center gap-2 text-center">
          <h3 className="flex items-center gap-1.5 text-sm font-medium text-foreground">
            <Sparkles className="size-3.5 text-primary" aria-hidden="true" />
            {title}
          </h3>
          <p className="text-xs text-muted-foreground">{description}</p>
          <UpgradeLink
            workspaceSlug={workspaceSlug}
            className={cn(buttonVariants({ variant: 'default' }), 'mt-1')}
          >
            {upgradeLabel}
          </UpgradeLink>
        </div>
      </div>
    </div>
  );
};

export { PlanGate };
