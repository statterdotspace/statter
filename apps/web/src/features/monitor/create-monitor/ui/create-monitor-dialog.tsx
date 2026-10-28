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
import { useCreateMonitor } from '../model/use-create-monitor';

interface CreateMonitorDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
}

const CreateMonitorDialog = ({ open, onOpenChange }: CreateMonitorDialogProps) => {
  const createMonitor = useCreateMonitor({ onClose: () => onOpenChange(false) });

  const handleOpenChange = (next: boolean) => {
    if (!next) createMonitor.form.reset();
    onOpenChange(next);
  };

  return (
    <Dialog open={open} onOpenChange={handleOpenChange}>
      <DialogContent className="max-h-[90vh] overflow-y-auto sm:max-w-2xl">
        <DialogHeader>
          <DialogTitle>Create monitor</DialogTitle>
        </DialogHeader>

        <form id="create-monitor-form" className="px-6 py-5" onSubmit={createMonitor.handleSubmit}>
          <MonitorFormFields form={createMonitor.form} idPrefix="create-monitor" />
        </form>

        <DialogFooter>
          <Button type="button" variant="outline" onClick={createMonitor.handleCancel}>
            Cancel
          </Button>
          <Button type="submit" form="create-monitor-form" disabled={createMonitor.isSubmitting}>
            {createMonitor.isSubmitting ? 'Adding...' : 'Add monitor'}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
};

export { CreateMonitorDialog };
