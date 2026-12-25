'use client';

import type { ReactNode } from 'react';
import { Button } from '@statter/ui/components/button';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@statter/ui/components/dialog';

interface MonitorSettingsDialogProps {
  open: boolean;
  title: string;
  description?: string;
  children: ReactNode;
  onCancel: () => void;
  onConfirm: () => void;
}

const MonitorSettingsDialog = ({
  open,
  title,
  description,
  children,
  onCancel,
  onConfirm,
}: MonitorSettingsDialogProps) => (
  <Dialog
    open={open}
    onOpenChange={(next) => {
      if (!next) onCancel();
    }}
  >
    <DialogContent
      className="max-h-[85vh] overflow-y-auto sm:max-w-md"
      showCloseButton={false}
      nestedOverlay
    >
      <DialogHeader>
        <DialogTitle>{title}</DialogTitle>
        {description ? <DialogDescription>{description}</DialogDescription> : null}
      </DialogHeader>

      <div className="flex flex-col gap-4 px-6 py-5">{children}</div>

      <DialogFooter>
        <Button type="button" variant="outline" onClick={onCancel}>
          Cancel
        </Button>
        <Button type="button" onClick={onConfirm}>
          Done
        </Button>
      </DialogFooter>
    </DialogContent>
  </Dialog>
);

export { MonitorSettingsDialog };
