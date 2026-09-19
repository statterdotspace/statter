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
    plan={locked ? lockPlan : null}
    title={label}
    description={`Share status updates using ${label}.`}
  >
    <div className="flex items-center justify-between gap-2 rounded-lg border px-3 py-2">
      <div className="flex min-w-0 items-center gap-2">
        {icon}
        <div className="min-w-0">
          <p className="flex items-center gap-2 text-sm font-medium">{label}</p>
          <p className="text-muted-foreground truncate font-mono text-xs">{value}</p>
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
