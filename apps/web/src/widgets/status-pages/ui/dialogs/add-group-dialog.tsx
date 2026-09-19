'use client';

import { zodResolver } from '@hookform/resolvers/zod';
import { useForm } from 'react-hook-form';
import type { CreateStatusPageGroupPayload, StatusPageGroupForm } from '@/entities/status-page';
import { statusPageGroupSchema } from '@/entities/status-page';
import { Button } from '@statter/ui/components/button';
import { Dialog, DialogContent, DialogFooter, DialogHeader, DialogTitle } from '@statter/ui/components/dialog';
import { Input } from '@statter/ui/components/input';
import { FieldLabel } from '@statter/ui/components/field-label';
import { Switch } from '@statter/ui/components/switch';
import { Textarea } from '@statter/ui/components/textarea';

interface AddGroupDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onCreate: (payload: CreateStatusPageGroupPayload) => Promise<unknown>;
}

const defaultValues: StatusPageGroupForm = {
  name: '',
  description: '',
  collapsedByDefault: false,
};

const AddGroupDialog = ({ open, onOpenChange, onCreate }: AddGroupDialogProps) => {
  const form = useForm<StatusPageGroupForm>({
    resolver: zodResolver(statusPageGroupSchema) as never,
    defaultValues,
  });

  const handleClose = (nextOpen: boolean) => {
    if (!nextOpen) form.reset(defaultValues);
    onOpenChange(nextOpen);
  };

  const handleSubmit = form.handleSubmit(async (values) => {
    try {
      await onCreate({
        name: values.name,
        description: values.description || undefined,
        collapsedByDefault: values.collapsedByDefault,
      });
      handleClose(false);
    } catch {
      // Surfaced by the hook's error toast.
    }
  });

  const { errors, isSubmitting } = form.formState;

  return (
    <Dialog open={open} onOpenChange={handleClose}>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle>Add a group</DialogTitle>
        </DialogHeader>

        <form id="add-group-form" className="space-y-3 px-6 py-5" onSubmit={handleSubmit}>
          <div className="flex flex-col gap-1">
            <FieldLabel
              htmlFor="group-name"
              hint="The section heading shown on the public status page."
            >
              Name
            </FieldLabel>
            <Input id="group-name" placeholder="Core services" {...form.register('name')} />
            {errors.name ? <p className="text-destructive text-xs">{errors.name.message}</p> : null}
          </div>

          <div className="flex flex-col gap-1">
            <FieldLabel
              htmlFor="group-description"
              hint="An optional short line shown under the group heading."
            >
              Description
            </FieldLabel>
            <Textarea
              id="group-description"
              className="min-h-16"
              {...form.register('description')}
            />
          </div>

          <label className="flex items-center justify-between gap-3 text-sm">
            <span>
              Collapsed by default
              <span className="text-muted-foreground block text-xs">
                Visitors see the group summary and can expand it.
              </span>
            </span>
            <Switch
              checked={form.watch('collapsedByDefault')}
              onCheckedChange={(checked) => form.setValue('collapsedByDefault', checked)}
            />
          </label>
        </form>

        <DialogFooter>
          <Button variant="outline" onClick={() => handleClose(false)}>
            Cancel
          </Button>
          <Button type="submit" form="add-group-form" disabled={isSubmitting}>
            {isSubmitting ? 'Adding...' : 'Add group'}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
};

export { AddGroupDialog };
