'use client';

import { zodResolver } from '@hookform/resolvers/zod';
import { useForm } from 'react-hook-form';
import type { Monitor } from '@/entities/monitor';
import type {
  CreateStatusPageComponentPayload,
  StatusPageComponentForm,
  StatusPageGroup,
} from '@/entities/status-page';
import { statusPageComponentSchema } from '@/entities/status-page';
import { Button } from '@statter/ui/components/button';
import { Dialog, DialogContent, DialogFooter, DialogHeader, DialogTitle } from '@statter/ui/components/dialog';
import { Input } from '@statter/ui/components/input';
import { FieldLabel } from '@statter/ui/components/field-label';
import { Switch } from '@statter/ui/components/switch';
import { Textarea } from '@statter/ui/components/textarea';
import {
  Select,
  SelectContent,
  SelectGroup,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@statter/ui/components';

interface AddComponentDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  monitors: Monitor[];
  groups: StatusPageGroup[];
  onCreate: (payload: CreateStatusPageComponentPayload) => Promise<unknown>;
}

const defaultValues: StatusPageComponentForm = {
  name: '',
  description: '',
  monitorId: '',
  groupId: '',
  showUptime: true,
  isVisible: true,
};

const AddComponentDialog = ({
  open,
  onOpenChange,
  monitors,
  groups,
  onCreate,
}: AddComponentDialogProps) => {
  const form = useForm<StatusPageComponentForm>({
    resolver: zodResolver(statusPageComponentSchema) as never,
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
        monitorId: values.monitorId || undefined,
        groupId: values.groupId || undefined,
        showUptime: values.showUptime,
        isVisible: values.isVisible,
      });
      handleClose(false);
    } catch {
      // Surfaced by the hook's error toast.
    }
  });

  const { errors, isSubmitting } = form.formState;

  return (
    <Dialog open={open} onOpenChange={handleClose}>
      <DialogContent className="sm:max-w-lg">
        <DialogHeader>
          <DialogTitle>Add a component</DialogTitle>
        </DialogHeader>

        <form id="add-component-form" className="space-y-3 px-6 py-5" onSubmit={handleSubmit}>
          <div className="flex flex-col gap-1">
            <FieldLabel
              htmlFor="component-name"
              hint="The name shown to visitors on the public status page."
            >
              Public name
            </FieldLabel>
            <Input id="component-name" placeholder="API" {...form.register('name')} />
            {errors.name ? <p className="text-destructive text-xs">{errors.name.message}</p> : null}
          </div>

          <div className="flex flex-col gap-1">
            <FieldLabel
              htmlFor="component-monitor"
              hint="Checks and incidents from this monitor drive the component's public status. Leave empty for an informational-only component."
            >
              Monitor
            </FieldLabel>
            <Select
              id="component-monitor"
              items={{
                '': 'No monitor - informational only',
                ...Object.fromEntries(monitors.map((monitor) => [monitor.id, monitor.name])),
              }}
              value={form.watch('monitorId') ?? ''}
              onValueChange={(value) =>
                form.setValue('monitorId', value ?? '', { shouldDirty: true })
              }
            >
              <SelectTrigger>
                <SelectValue placeholder="No monitor - informational only" />
              </SelectTrigger>
              <SelectContent className="w-full">
                <SelectGroup>
                  <SelectItem value="">No monitor - informational only</SelectItem>
                  {monitors.map((monitor) => (
                    <SelectItem key={monitor.id} value={monitor.id}>
                      {monitor.name}
                    </SelectItem>
                  ))}
                </SelectGroup>
              </SelectContent>
            </Select>
            <p className="text-muted-foreground text-xs">
              Checks and incidents from this monitor drive the component&apos;s public status.
            </p>
          </div>

          {groups.length > 0 ? (
            <div className="flex flex-col gap-1">
              <FieldLabel
                htmlFor="component-group"
                hint="Group this component under a section on the page, or leave it at the top level."
              >
                Group
              </FieldLabel>
              <Select
                id="component-group"
                items={{
                  '': 'Top level',
                  ...Object.fromEntries(groups.map((group) => [group.id, group.name])),
                }}
                value={form.watch('groupId') ?? ''}
                onValueChange={(value) =>
                  form.setValue('groupId', value ?? '', { shouldDirty: true })
                }
              >
                <SelectTrigger>
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectGroup>
                    <SelectItem value="">Top level</SelectItem>
                    {groups.map((group) => (
                      <SelectItem key={group.id} value={group.id}>
                        {group.name}
                      </SelectItem>
                    ))}
                  </SelectGroup>
                </SelectContent>
              </Select>
            </div>
          ) : null}

          <div className="flex flex-col gap-1">
            <FieldLabel
              htmlFor="component-description"
              hint="An optional short line shown under the component name to explain what it covers."
            >
              Description
            </FieldLabel>
            <Textarea
              id="component-description"
              className="min-h-16"
              placeholder="What this component covers"
              {...form.register('description')}
            />
          </div>

          <label className="flex items-center justify-between gap-3 text-sm">
            <span>
              Show uptime history
              <span className="text-muted-foreground block text-xs">
                Renders the daily uptime bar under this component.
              </span>
            </span>
            <Switch
              checked={form.watch('showUptime')}
              onCheckedChange={(checked) => form.setValue('showUptime', checked)}
            />
          </label>

          <label className="flex items-center justify-between gap-3 text-sm">
            <span>
              Visible
              <span className="text-muted-foreground block text-xs">
                Hidden components keep collecting history but are not shown publicly.
              </span>
            </span>
            <Switch
              checked={form.watch('isVisible')}
              onCheckedChange={(checked) => form.setValue('isVisible', checked)}
            />
          </label>
        </form>

        <DialogFooter>
          <Button variant="outline" onClick={() => handleClose(false)}>
            Cancel
          </Button>
          <Button type="submit" form="add-component-form" disabled={isSubmitting}>
            {isSubmitting ? 'Adding...' : 'Add component'}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
};

export { AddComponentDialog };
