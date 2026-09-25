import type { UseFormReturn } from 'react-hook-form';
import { Button } from '@statter/ui/components/button';
import {
  Dialog,
  DialogContent,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@statter/ui/components/dialog';
import { MonitorFormFields } from '../../shared/ui/monitor-form-fields';
import type { EditMonitorPayload } from '../../shared/model/types';

interface EditMonitorDialogProps {
  isOpen: boolean;
  onOpenChange: (open: boolean) => void;
  form: UseFormReturn<EditMonitorPayload>;
  onSubmit: (event?: React.BaseSyntheticEvent) => void;
  isSubmitting: boolean;
  excludeMonitorId?: string;
}

const EditMonitorDialog = ({
  isOpen,
  onOpenChange,
  form,
  onSubmit,
  isSubmitting,
  excludeMonitorId,
}: EditMonitorDialogProps) => {
  return (
    <Dialog open={isOpen} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-2xl">
        <DialogHeader>
          <DialogTitle>Edit Monitor</DialogTitle>
        </DialogHeader>

        <form id="edit-monitor-form" className="px-6 py-5" onSubmit={onSubmit}>
          <MonitorFormFields form={form} idPrefix="edit-monitor" excludeMonitorId={excludeMonitorId} />
        </form>

        <DialogFooter>
          <Button variant="outline" onClick={() => onOpenChange(false)}>
            Cancel
          </Button>
          <Button type="submit" form="edit-monitor-form" disabled={isSubmitting}>
            {isSubmitting ? 'Saving...' : 'Save changes'}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
};

export { EditMonitorDialog };
