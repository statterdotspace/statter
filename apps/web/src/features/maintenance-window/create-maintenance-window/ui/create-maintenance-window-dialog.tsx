'use client';

import { ChevronRight, Plus } from 'lucide-react';
import { Button } from '@statter/ui/components/button';
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from '@statter/ui/components/dialog';
import { useCreateMaintenanceWindow } from '../model/use-create-maintenance-window';
import { MaintenanceWindowForm } from '../../shared/ui/maintenance-window-form';

export const CreateMaintenanceWindowDialog = () => {
  const create = useCreateMaintenanceWindow();

  return (
    <Dialog open={create.isOpen} onOpenChange={create.handleOpenChange}>
      <DialogTrigger render={<Button size="lg" className="gap-2" />}>
        <Plus className="size-4" />
        Schedule window
      </DialogTrigger>
      <DialogContent className="max-h-[90vh] overflow-y-auto sm:max-w-4xl">
        <DialogHeader className="pb-4">
          <DialogTitle className="flex items-center gap-2 text-base">
            <span className="font-normal text-muted-foreground">Maintenance</span>
            <ChevronRight className="size-4 text-muted-foreground/60" aria-hidden />
            New window
          </DialogTitle>
        </DialogHeader>

        <MaintenanceWindowForm
          form={create.form}
          idPrefix="create-mw"
          formId="create-mw-form"
          onSubmit={create.handleSubmit}
          onCancel={() => create.handleOpenChange(false)}
          submitLabel="Schedule"
          submittingLabel="Scheduling..."
          isSubmitting={create.isSubmitting}
        />
      </DialogContent>
    </Dialog>
  );
};
