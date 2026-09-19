'use client';

import { Plus } from 'lucide-react';
import { Button } from '@statter/ui/components/button';
import {
  Dialog,
  DialogContent,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from '@statter/ui/components/dialog';
import { useCreateMaintenanceWindow } from '../model/use-create-maintenance-window';
import { MaintenanceWindowFormFields } from '../../shared/ui/maintenance-window-form-fields';

export const CreateMaintenanceWindowDialog = () => {
  const create = useCreateMaintenanceWindow();

  return (
    <Dialog open={create.isOpen} onOpenChange={create.handleOpenChange}>
      <DialogTrigger render={<Button size="lg" className="gap-2" />}>
        <Plus className="size-4" />
        Schedule window
      </DialogTrigger>
      <DialogContent className="sm:max-w-lg">
        <DialogHeader>
          <DialogTitle>Schedule maintenance window</DialogTitle>
        </DialogHeader>

        <form id="create-mw-form" className="space-y-3 px-6 py-5" onSubmit={create.handleSubmit}>
          <MaintenanceWindowFormFields form={create.form} idPrefix="create-mw" />
        </form>

        <DialogFooter>
          <Button variant="outline" onClick={() => create.handleOpenChange(false)}>
            Cancel
          </Button>
          <Button type="submit" form="create-mw-form" disabled={create.isSubmitting}>
            {create.isSubmitting ? 'Scheduling...' : 'Schedule'}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
};
