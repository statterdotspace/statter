'use client';

import type { DnsInstruction } from '@/entities/status-page';
import { Badge } from '@statter/ui/components/badge';
import { Button } from '@statter/ui/components/button';
import { Copy } from 'lucide-react';
import { toast } from 'sonner';

const DnsRow = ({ instruction }: { instruction: DnsInstruction }) => {
  const copyValue = async () => {
    await navigator.clipboard.writeText(instruction.value);
    toast.success('Copied');
  };

  return (
    <div className="rounded-lg border p-3">
      <div className="flex items-center justify-between gap-2">
        <Badge variant="secondary">{instruction.type}</Badge>
        <Button variant="ghost" size="icon-sm" onClick={copyValue} aria-label="Copy value">
          <Copy className="size-4" />
        </Button>
      </div>
      <dl className="mt-2 grid gap-1 text-xs">
        <div className="flex gap-2">
          <dt className="text-muted-foreground w-14 shrink-0">Name</dt>
          <dd className="font-mono break-all">{instruction.name}</dd>
        </div>
        <div className="flex gap-2">
          <dt className="text-muted-foreground w-14 shrink-0">Value</dt>
          <dd className="font-mono break-all">{instruction.value}</dd>
        </div>
      </dl>
      <p className="text-muted-foreground mt-2 text-xs">{instruction.description}</p>
    </div>
  );
};

export { DnsRow };
