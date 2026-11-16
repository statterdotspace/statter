'use client';

import { useState } from 'react';
import { Check, Copy, TriangleAlert } from 'lucide-react';
import { toast } from 'sonner';
import { Button } from '@statter/ui/components/button';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@statter/ui/components/dialog';
import { Input } from '@statter/ui/components/input';
import { ENV_CONFIG } from '@/shared/config';
import type { CreatedApiKey } from '@/entities/api-key';

interface ApiKeyTokenDialogProps {
  apiKey: CreatedApiKey | null;
  onOpenChange: (open: boolean) => void;
}

/**
 * The one place the plaintext token is ever shown. Only its hash is stored, so
 * closing this dialog without copying means minting a new key.
 */
const ApiKeyTokenDialog = ({ apiKey, onOpenChange }: ApiKeyTokenDialogProps) => {
  const [isCopied, setIsCopied] = useState(false);

  const handleCopy = async () => {
    if (!apiKey) return;

    try {
      if (!navigator.clipboard) throw new Error('Clipboard API is not available');
      await navigator.clipboard.writeText(apiKey.token);
      setIsCopied(true);
      toast.success('API key copied');
    } catch {
      toast.error('Could not copy the key — select it and copy manually');
    }
  };

  const handleOpenChange = (open: boolean) => {
    if (!open) setIsCopied(false);
    onOpenChange(open);
  };

  return (
    <Dialog open={Boolean(apiKey)} onOpenChange={handleOpenChange}>
      <DialogContent className="sm:max-w-lg">
        <DialogHeader>
          <DialogTitle>Copy your API key</DialogTitle>
          <DialogDescription>
            {apiKey ? `“${apiKey.name}” is ready to use.` : null} This is the only time the token is
            shown.
          </DialogDescription>
        </DialogHeader>

        <div className="flex flex-col gap-4 px-6 py-5">
          <div className="relative">
            <Input readOnly value={apiKey?.token ?? ''} className="pr-10 font-mono text-xs" />
            <Button
              type="button"
              size="icon-sm"
              variant="ghost"
              aria-label="Copy API key"
              className="absolute top-1/2 right-1 -translate-y-1/2"
              onClick={() => void handleCopy()}
            >
              {isCopied ? <Check className="size-4" /> : <Copy className="size-4" />}
            </Button>
          </div>

          <p className="flex items-start gap-2 rounded-lg border border-amber-400/50 bg-amber-50 px-3 py-2 text-xs text-amber-700 dark:border-amber-400/30 dark:bg-amber-950/40 dark:text-amber-400">
            <TriangleAlert className="mt-0.5 size-3.5 shrink-0" />
            Store it in your secret manager now. We keep only a hash, so a lost key has to be
            replaced.
          </p>

          <div className="flex flex-col gap-1.5">
            <span className="text-xs font-medium tracking-wide text-neutral-500 uppercase">
              Try it
            </span>
            <pre className="overflow-x-auto rounded-lg border border-border bg-muted/40 px-3 py-2 font-mono text-xs">
              {`curl -H "Authorization: Bearer ${apiKey?.token ?? ''}" \\\n  ${ENV_CONFIG.API_URL}/api-keys/verify`}
            </pre>
          </div>
        </div>

        <DialogFooter>
          <Button onClick={() => handleOpenChange(false)}>Done</Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
};

export { ApiKeyTokenDialog };
