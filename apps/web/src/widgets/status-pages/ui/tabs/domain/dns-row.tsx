'use client';

import type { DnsInstruction } from '@/entities/status-page';
import { Button } from '@statter/ui/components/button';
import { Copy } from 'lucide-react';
import { toast } from 'sonner';

const DnsRow = ({ instruction }: { instruction: DnsInstruction }) => {
  const copyValue = async () => {
    await navigator.clipboard.writeText(instruction.value);
    toast.success('Copied');
  };

  return (
    <div className="group/dns flex items-start gap-3 px-3 py-3 transition-colors hover:bg-muted/40">
      <span className="mt-0.5 inline-flex h-5 shrink-0 items-center rounded-md border border-border bg-muted/60 px-1.5 font-mono text-[11px] leading-none text-muted-foreground">
        {instruction.type}
      </span>
      <div className="min-w-0 flex-1 space-y-1">
        <dl className="grid grid-cols-[3.5rem_minmax(0,1fr)] gap-x-2 gap-y-0.5 text-xs">
          <dt className="text-muted-foreground">Name</dt>
          <dd className="font-mono break-all text-foreground">{instruction.name}</dd>
          <dt className="text-muted-foreground">Value</dt>
          <dd className="font-mono break-all text-foreground">{instruction.value}</dd>
        </dl>
        <p className="text-xs text-muted-foreground">{instruction.description}</p>
      </div>
      <Button variant="ghost" size="icon-sm" onClick={copyValue} aria-label="Copy value">
        <Copy className="size-4" />
      </Button>
    </div>
  );
};

export { DnsRow };
