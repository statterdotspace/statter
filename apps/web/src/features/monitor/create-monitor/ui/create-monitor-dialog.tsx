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
import { MonitorFormFields } from '../../shared/ui/monitor-form-fields';
import { useCreateMonitor } from '../model/use-create-monitor';

const CreateMonitorDialog = () => {
  const createMonitor = useCreateMonitor();

  return (
    <Dialog open={createMonitor.isOpen} onOpenChange={createMonitor.handleOpenChange}>
      <DialogTrigger render={<Button size="lg" className="gap-2" />}>
        <Plus className="size-4" />
        Add monitor
      </DialogTrigger>

      <DialogContent className="sm:max-w-3xl">
        <DialogHeader>
          <DialogTitle>Create Monitor</DialogTitle>
        </DialogHeader>

        <form id="create-monitor-form" className="px-6 py-5" onSubmit={createMonitor.handleSubmit}>
          <MonitorFormFields form={createMonitor.form} idPrefix="create-monitor" />
        </form>

        <DialogFooter>
          <Button variant="outline" onClick={() => createMonitor.handleOpenChange(false)}>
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
