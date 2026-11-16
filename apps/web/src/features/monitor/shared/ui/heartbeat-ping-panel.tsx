'use client';

import { useState } from 'react';
import { Check, Copy } from 'lucide-react';
import { toast } from 'sonner';
import { Button } from '@statter/ui/components/button';
import { Input } from '@statter/ui/components/input';
import { getHeartbeatCurl, getHeartbeatPingUrl } from '@/entities/monitor';
import type { HeartbeatMonitorConfig } from '@/entities';

interface HeartbeatPingPanelProps {
  config: HeartbeatMonitorConfig | null | undefined;
}

/**
 * Shows a heartbeat's ping URL and a ready-to-paste curl. The URL carries the
 * secret token, so it is treated like a credential — copyable, read-only.
 */
const HeartbeatPingPanel = ({ config }: HeartbeatPingPanelProps) => {
  const [isCopied, setIsCopied] = useState(false);
  const pingUrl = getHeartbeatPingUrl(config);
  const curl = getHeartbeatCurl(config);

  if (!pingUrl) return null;

  const handleCopy = async () => {
    try {
      if (!navigator.clipboard) throw new Error('Clipboard API is not available');
      await navigator.clipboard.writeText(pingUrl);
      setIsCopied(true);
      toast.success('Ping URL copied');
    } catch {
      toast.error('Could not copy — select the URL and copy manually');
    }
  };

  return (
    <div className="flex flex-col gap-3">
      <div className="flex flex-col gap-1.5">
        <span className="text-xs font-medium tracking-wide text-neutral-500 uppercase">
          Ping URL
        </span>
        <div className="relative">
          <Input readOnly value={pingUrl} className="pr-10 font-mono text-xs" />
          <Button
            type="button"
            size="icon-sm"
            variant="ghost"
            aria-label="Copy ping URL"
            className="absolute top-1/2 right-1 -translate-y-1/2"
            onClick={() => void handleCopy()}
          >
            {isCopied ? <Check className="size-4" /> : <Copy className="size-4" />}
          </Button>
        </div>
        <p className="text-xs text-muted-foreground">
          Call this URL from your job when it finishes successfully. A ping that doesn&apos;t arrive
          in time opens an incident.
        </p>
      </div>

      {curl ? (
        <div className="flex flex-col gap-1.5">
          <span className="text-xs font-medium tracking-wide text-neutral-500 uppercase">
            Example
          </span>
          <pre className="overflow-x-auto rounded-lg border border-border bg-muted/40 px-3 py-2 font-mono text-xs">
            {curl}
          </pre>
        </div>
      ) : null}
    </div>
  );
};

export { HeartbeatPingPanel };
