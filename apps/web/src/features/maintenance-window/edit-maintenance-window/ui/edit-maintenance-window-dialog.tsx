'use client';

import { ChevronRight } from 'lucide-react';
import type { UseFormReturn } from 'react-hook-form';
import type { CreateMaintenanceWindowForm } from '@/entities/maintenance-window';
import { Dialog, DialogContent, DialogHeader, DialogTitle } from '@statter/ui/components/dialog';
import { MaintenanceWindowForm } from '../../shared/ui/maintenance-window-form';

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
  const name = form.watch('name');

  return (
    <Dialog open={isOpen} onOpenChange={onOpenChange}>
      <DialogContent className="max-h-[90vh] overflow-y-auto sm:max-w-4xl">
        <DialogHeader className="pb-4">
          <DialogTitle className="flex items-center gap-2 text-base">
            <span className="font-normal text-muted-foreground">Maintenance</span>
            <ChevronRight className="size-4 text-muted-foreground/60" aria-hidden />
            <span className="truncate">{name || 'Edit window'}</span>
          </DialogTitle>
        </DialogHeader>

        <MaintenanceWindowForm
          form={form}
          idPrefix="edit-mw"
          formId="edit-mw-form"
          onSubmit={onSubmit}
          onCancel={() => onOpenChange(false)}
          submitLabel="Save changes"
          submittingLabel="Saving..."
          isSubmitting={isSubmitting}
        />
      </DialogContent>
    </Dialog>
  );
};
