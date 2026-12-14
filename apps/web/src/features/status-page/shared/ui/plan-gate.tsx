'use client';

import type { ReactNode } from 'react';
import { useParams } from 'next/navigation';
import { Sparkles } from 'lucide-react';
import { buttonVariants } from '@statter/ui/components/button';
import { UpgradeLink, useInstanceConfig } from '@/entities/instance';
import { cn } from '@/shared/lib/utils';

interface PlanGateProps {
  plan: string | null;
  title: string;
  description: string;
  children?: ReactNode;
  preview?: ReactNode;
  className?: string;
}

/** Preview a paid feature with an accessible upgrade action above it. */
const PlanGate = ({ plan, title, description, children, preview, className }: PlanGateProps) => {
  const { workspaceSlug } = useParams<{ workspaceSlug: string }>();
  const { isCloud } = useInstanceConfig();
  if (!plan) return <>{children}</>;

  return (
    <div
      className={cn('relative isolate grid overflow-hidden rounded-xl bg-background', className)}
    >
      <div
        inert
        aria-hidden="true"
        className="pointer-events-none col-start-1 row-start-1 select-none"
      >
        {preview ?? children}
      </div>
      <div className="absolute inset-0 bg-linear-to-t from-background from-70% to-background/40" />
      <div className="relative z-10 col-start-1 row-start-1 flex touch-pan-y items-center justify-center px-5 pb-10 pt-28">
        <div className="flex w-full max-w-md flex-col items-center gap-3 text-center">
          <div className="flex size-10 items-center justify-center rounded-xl border bg-muted text-primary">
            <Sparkles className="size-5" aria-hidden="true" />
          </div>
          <h3 className="text-base font-semibold text-foreground">{title}</h3>
          <p className="text-sm font-normal text-muted-foreground">{description}</p>
          <UpgradeLink
            workspaceSlug={workspaceSlug}
            className={cn(buttonVariants({ variant: 'default' }), 'mt-1')}
          >
            {isCloud ? `Upgrade to ${plan}` : 'Enterprise license required'}
          </UpgradeLink>
        </div>
      </div>
    </div>
  );
};

export { PlanGate };
