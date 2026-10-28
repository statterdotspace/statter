'use client';

import { Button } from '@statter/ui/components/button';
import {
  Dialog,
  DialogContent,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@statter/ui/components/dialog';
import { MonitorFormFields } from '../../shared/ui/monitor-form-fields';
import { useEditMonitor } from '../model/use-edit-monitor';

interface EditMonitorDialogProps {
  /** The monitor being edited; `null` keeps the dialog closed. */
  monitorId: string | null;
  onOpenChange: (open: boolean) => void;
}

const EditMonitorDialog = ({ monitorId, onOpenChange }: EditMonitorDialogProps) => {
  const open = monitorId !== null;
  const editMonitor = useEditMonitor({
    monitorId: monitorId ?? '',
    onClose: () => onOpenChange(false),
  });

  return (
    <Dialog open={open} onOpenChange={(next) => !next && onOpenChange(false)}>
      <DialogContent className="max-h-[90vh] overflow-y-auto sm:max-w-2xl">
        <DialogHeader>
          <DialogTitle>Edit monitor</DialogTitle>
        </DialogHeader>

        {editMonitor.isLoading ? (
          <p className="px-6 py-5 text-sm text-muted-foreground">Loading monitor...</p>
        ) : editMonitor.isNotFound || !editMonitor.monitor ? (
          <p className="px-6 py-5 text-sm text-muted-foreground">Monitor not found.</p>
        ) : (
          <form id="edit-monitor-form" className="px-6 py-5" onSubmit={editMonitor.handleSubmit}>
            <MonitorFormFields
              form={editMonitor.form}
              idPrefix="edit-monitor"
              excludeMonitorId={monitorId ?? undefined}
            />
          </form>
        )}

        <DialogFooter>
          <Button type="button" variant="outline" onClick={editMonitor.handleCancel}>
            Cancel
          </Button>
          <Button
            type="submit"
            form="edit-monitor-form"
            disabled={editMonitor.isSubmitting || !editMonitor.monitor}
          >
            {editMonitor.isSubmitting ? 'Saving...' : 'Save changes'}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
};

export { EditMonitorDialog };
