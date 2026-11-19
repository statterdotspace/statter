'use client';

import { ChevronRight } from 'lucide-react';
import { Button } from '@statter/ui/components/button';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@statter/ui/components/dialog';
import { monitorTypeLabel } from '@/entities/monitor';
import type { HeartbeatMonitorConfig } from '@/entities';
import { MonitorForm } from '../../shared/ui/monitor-form';
import { MonitorTypeIcon } from '../../shared/ui/monitor-type-icon';
import { HeartbeatPingPanel } from '../../shared/ui/heartbeat-ping-panel';
import { useCreateMonitor } from '../model/use-create-monitor';

interface CreateMonitorDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
}

const CreateMonitorDialog = ({ open, onOpenChange }: CreateMonitorDialogProps) => {
  const createMonitor = useCreateMonitor({ onClose: () => onOpenChange(false) });
  const created = createMonitor.createdHeartbeat;
  const type = createMonitor.form.watch('type');

  const handleOpenChange = (next: boolean) => {
    if (next) {
      onOpenChange(true);
      return;
    }
    createMonitor.handleCancel();
  };

  return (
    <Dialog open={open} onOpenChange={handleOpenChange}>
      <DialogContent className="max-h-[90vh] overflow-y-auto sm:max-w-4xl">
        {created ? (
          <>
            <DialogHeader>
              <DialogTitle>Heartbeat created</DialogTitle>
              <DialogDescription>
                “{created.name}” is ready. Point your job at the ping URL below.
              </DialogDescription>
            </DialogHeader>

            <div className="px-6 py-5">
              <HeartbeatPingPanel config={created.config as HeartbeatMonitorConfig | null} />
            </div>

            <DialogFooter>
              <Button type="button" onClick={createMonitor.finish}>
                Done
              </Button>
            </DialogFooter>
          </>
        ) : (
          <>
            <DialogHeader className="pb-4">
              <DialogTitle className="flex items-center gap-2 text-base">
                <span className="font-normal text-muted-foreground">Monitors</span>
                <ChevronRight className="size-4 text-muted-foreground/60" aria-hidden />
                <span className="inline-flex items-center gap-1.5">
                  <MonitorTypeIcon type={type} className="text-muted-foreground" />
                  New {monitorTypeLabel[type]} monitor
                </span>
              </DialogTitle>
            </DialogHeader>

            <MonitorForm
              form={createMonitor.form}
              idPrefix="create-monitor"
              formId="create-monitor-form"
              onSubmit={createMonitor.handleSubmit}
              onCancel={createMonitor.handleCancel}
              submitLabel="Add monitor"
              submittingLabel="Adding..."
              isSubmitting={createMonitor.isSubmitting}
            />
          </>
        )}
      </DialogContent>
    </Dialog>
  );
};

export { CreateMonitorDialog };
