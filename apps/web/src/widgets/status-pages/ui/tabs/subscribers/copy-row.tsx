'use client';

import { PlanGate } from '@/features/status-page';
import { Button } from '@statter/ui/components/button';
import { Copy } from 'lucide-react';
import { toast } from 'sonner';

interface CopyRowProps {
  icon: React.ReactNode;
  label: string;
  value: string;
  locked: boolean;
  lockPlan: string | null;
}

const CopyRow = ({ icon, label, value, locked, lockPlan }: CopyRowProps) => (
  <PlanGate
    variant="inline"
    className="pr-3"
    plan={locked ? lockPlan : null}
    title={label}
    description={`Share status updates using ${label}.`}
  >
    <div className="flex items-center justify-between gap-3 px-3 py-2.5 transition-colors hover:bg-muted/40">
      <div className="flex min-w-0 items-center gap-3">
        <span className="shrink-0 text-muted-foreground [&>svg]:size-4">{icon}</span>
        <div className="min-w-0">
          <p className="text-sm font-medium text-foreground">{label}</p>
          <p className="truncate font-mono text-xs text-muted-foreground" title={value}>
            {value}
          </p>
        </div>
      </div>
      <Button
        variant="ghost"
        size="icon-sm"
        disabled={locked}
        aria-label={`Copy ${label}`}
        onClick={async () => {
          await navigator.clipboard.writeText(value);
          toast.success('Copied');
        }}
      >
        <Copy className="size-4" />
      </Button>
    </div>
  </PlanGate>
);

export { CopyRow };
