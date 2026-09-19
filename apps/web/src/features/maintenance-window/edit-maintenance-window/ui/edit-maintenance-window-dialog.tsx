'use client';

import type { UseFormReturn } from 'react-hook-form';
import type { CreateMaintenanceWindowForm } from '@/entities/maintenance-window';
import { Button } from '@statter/ui/components/button';
import { Dialog, DialogContent, DialogFooter, DialogHeader, DialogTitle } from '@statter/ui/components/dialog';
import { MaintenanceWindowFormFields } from '../../shared/ui/maintenance-window-form-fields';

interface EditMaintenanceWindowDialogProps {
  isOpen: boolean;
  onOpenChange: (open: boolean) => void;
  form: UseFormReturn<CreateMaintenanceWindowForm>;
  onSubmit: (event?: React.BaseSyntheticEvent) => void;
  isSubmitting: boolean;
}

export const EditMaintenanceWindowDialog = ({
  isOpen,
  onOpenChange,
  form,
  onSubmit,
  isSubmitting,
}: EditMaintenanceWindowDialogProps) => {
  return (
    <Dialog open={isOpen} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-lg">
        <DialogHeader>
          <DialogTitle>Edit maintenance window</DialogTitle>
        </DialogHeader>

        <form id="edit-mw-form" className="space-y-3 px-6 py-5" onSubmit={onSubmit}>
          <MaintenanceWindowFormFields form={form} idPrefix="edit-mw" />
        </form>

        <DialogFooter>
          <Button variant="outline" onClick={() => onOpenChange(false)}>
            Cancel
          </Button>
          <Button type="submit" form="edit-mw-form" disabled={isSubmitting}>
            {isSubmitting ? 'Saving...' : 'Save changes'}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
};
