'use client';

import { ChevronRight } from 'lucide-react';
import { Button } from '@statter/ui/components/button';
import {
  Dialog,
  DialogContent,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@statter/ui/components/dialog';
import { monitorTypeLabel } from '@/entities/monitor';
import { MonitorForm } from '../../shared/ui/monitor-form';
import { MonitorTypeIcon } from '../../shared/ui/monitor-type-icon';
import { useEditMonitor } from '../model/use-edit-monitor';

interface EditMonitorDialogProps {
  monitorId: string | null;
  onOpenChange: (open: boolean) => void;
}

const EditMonitorDialog = ({ monitorId, onOpenChange }: EditMonitorDialogProps) => {
  const open = monitorId !== null;
  const editMonitor = useEditMonitor({
    monitorId: monitorId ?? '',
    onClose: () => onOpenChange(false),
  });
  const type = editMonitor.form.watch('type');
  const isReady = !editMonitor.isLoading && !editMonitor.isNotFound && Boolean(editMonitor.monitor);

  return (
    <Dialog open={open} onOpenChange={(next) => !next && editMonitor.handleCancel()}>
      <DialogContent className="max-h-[90vh] overflow-y-auto sm:max-w-4xl">
        <DialogHeader className="pb-4">
          <DialogTitle className="flex items-center gap-2 text-base">
            <span className="font-normal text-muted-foreground">Monitors</span>
            <ChevronRight className="size-4 text-muted-foreground/60" aria-hidden />
            <span className="inline-flex items-center gap-1.5">
              <MonitorTypeIcon type={type} className="text-muted-foreground" />
              {editMonitor.monitor?.name ?? `Edit ${monitorTypeLabel[type]} monitor`}
            </span>
          </DialogTitle>
        </DialogHeader>

        {isReady ? (
          <MonitorForm
            form={editMonitor.form}
            idPrefix="edit-monitor"
            formId="edit-monitor-form"
            onSubmit={editMonitor.handleSubmit}
            onCancel={editMonitor.handleCancel}
            submitLabel="Save changes"
            submittingLabel="Saving..."
            isSubmitting={editMonitor.isSubmitting}
            excludeMonitorId={monitorId ?? undefined}
          />
        ) : (
          <>
            <p className="px-6 py-5 text-sm text-muted-foreground">
              {editMonitor.isLoading ? 'Loading monitor...' : 'Monitor not found.'}
            </p>

            <DialogFooter>
              <Button type="button" variant="outline" onClick={editMonitor.handleCancel}>
                Cancel
              </Button>
            </DialogFooter>
          </>
        )}
      </DialogContent>
    </Dialog>
  );
};

export { EditMonitorDialog };
