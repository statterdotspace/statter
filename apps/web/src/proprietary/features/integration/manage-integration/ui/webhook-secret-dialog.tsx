// SPDX-License-Identifier: LicenseRef-Statter-Proprietary
'use client';

import { TriangleAlert } from 'lucide-react';
import { Button } from '@statter/ui/components/button';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@statter/ui/components/dialog';
import { FieldLabel } from '@statter/ui/components/field-label';
import { Input } from '@statter/ui/components/input';
import type { WebhookSecret } from '@/proprietary/entities/integration';

interface WebhookSecretDialogProps {
  secret: WebhookSecret | null;
  onOpenChange: (open: boolean) => void;
}

const WebhookSecretDialog = ({ secret, onOpenChange }: WebhookSecretDialogProps) => (
  <Dialog open={Boolean(secret)} onOpenChange={onOpenChange}>
    <DialogContent className="sm:max-w-lg">
      <DialogHeader>
        <DialogTitle>Set up the webhook</DialogTitle>
        <DialogDescription>
          Add a webhook on the tracker with this URL and secret, sending issue events. Statter uses
          it to show when the issue is closed, reopened or reassigned — it never resolves the
          incident for you.
        </DialogDescription>
      </DialogHeader>

      <div className="flex flex-col gap-4 px-6 py-5">
        <div className="flex flex-col gap-1.5">
          <FieldLabel htmlFor="webhook-url">Payload URL</FieldLabel>
          <Input
            id="webhook-url"
            readOnly
            value={secret?.webhookUrl ?? ''}
            className="font-mono text-xs"
            onFocus={(event) => event.target.select()}
          />
        </div>
        <div className="flex flex-col gap-1.5">
          <FieldLabel htmlFor="webhook-secret">Secret</FieldLabel>
          <Input
            id="webhook-secret"
            readOnly
            value={secret?.webhookSecret ?? ''}
            className="font-mono text-xs"
            onFocus={(event) => event.target.select()}
          />
        </div>

        <p className="flex items-start gap-2 rounded-lg border border-amber-400/50 bg-amber-50 px-3 py-2 text-xs text-amber-700 dark:border-amber-400/30 dark:bg-amber-950/40 dark:text-amber-400">
          <TriangleAlert className="mt-0.5 size-3.5 shrink-0" />
          Copy the secret now — it is shown only once. Use content type application/json.
        </p>
      </div>

      <DialogFooter>
        <Button onClick={() => onOpenChange(false)}>Done</Button>
      </DialogFooter>
    </DialogContent>
  </Dialog>
);

export { WebhookSecretDialog };
