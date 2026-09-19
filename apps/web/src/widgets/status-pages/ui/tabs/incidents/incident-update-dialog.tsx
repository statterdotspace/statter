'use client';

import { Controller } from 'react-hook-form';
import { INCIDENT_STATUS_FLOW, INCIDENT_STATUS_LABEL } from '@/entities/status-page';
import { useStatusPageIncidents } from '@/features/status-page';
import { Button } from '@statter/ui/components/button';
import {
  Dialog,
  DialogContent,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@statter/ui/components/dialog';
import { Label } from '@statter/ui/components/label';
import {
  Select,
  SelectContent,
  SelectGroup,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@statter/ui/components/select';
import { Switch } from '@statter/ui/components/switch';
import { Textarea } from '@statter/ui/components/textarea';

interface IncidentUpdateDialogProps {
  incidents: Pick<
    ReturnType<typeof useStatusPageIncidents>,
    'activeIncident' | 'closeUpdate' | 'handleAddUpdate' | 'updateForm' | 'isAddingUpdate'
  >;
}

const IncidentUpdateDialog = ({ incidents }: IncidentUpdateDialogProps) => {
  return (
    <Dialog
      open={Boolean(incidents.activeIncident)}
      onOpenChange={(open) => {
        if (!open) incidents.closeUpdate();
      }}
    >
      <DialogContent className="sm:max-w-lg">
        <DialogHeader>
          <DialogTitle>Post an update</DialogTitle>
        </DialogHeader>

        <form
          id="incident-update-form"
          className="space-y-3 px-6 py-5"
          onSubmit={incidents.handleAddUpdate}
        >
          <div className="flex flex-col gap-1">
            <Label htmlFor="update-status">Stage</Label>
            <Controller
              control={incidents.updateForm.control}
              name="status"
              render={({ field }) => (
                <Select
                  items={INCIDENT_STATUS_LABEL}
                  value={field.value}
                  onValueChange={(value) => {
                    if (value !== null) field.onChange(value);
                  }}
                >
                  <SelectTrigger
                    id="update-status"
                    ref={field.ref}
                    onBlur={field.onBlur}
                    className="w-full"
                  >
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent
                    alignItemWithTrigger={false}
                    align="start"
                    side="bottom"
                    sideOffset={4}
                  >
                    <SelectGroup>
                      {INCIDENT_STATUS_FLOW.map((status) => (
                        <SelectItem key={status} value={status}>
                          {INCIDENT_STATUS_LABEL[status]}
                        </SelectItem>
                      ))}
                    </SelectGroup>
                  </SelectContent>
                </Select>
              )}
            />
            <p className="text-muted-foreground text-xs">
              Choosing &quot;Resolved&quot; closes the incident and releases its components.
            </p>
          </div>

          <div className="flex flex-col gap-1">
            <Label htmlFor="update-body">Update</Label>
            <Textarea
              id="update-body"
              className="min-h-24"
              placeholder="We identified the cause and are rolling out a fix."
              {...incidents.updateForm.register('body')}
            />
            {incidents.updateForm.formState.errors.body ? (
              <p className="text-destructive text-xs">
                {incidents.updateForm.formState.errors.body.message}
              </p>
            ) : null}
          </div>

          <label className="flex items-center justify-between gap-3 text-sm">
            <span>Notify subscribers</span>
            <Switch
              checked={incidents.updateForm.watch('notifySubscribers')}
              onCheckedChange={(checked) =>
                incidents.updateForm.setValue('notifySubscribers', checked)
              }
            />
          </label>
        </form>

        <DialogFooter>
          <Button variant="outline" onClick={incidents.closeUpdate}>
            Cancel
          </Button>
          <Button type="submit" form="incident-update-form" disabled={incidents.isAddingUpdate}>
            {incidents.isAddingUpdate ? 'Posting...' : 'Post update'}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
};

export { IncidentUpdateDialog };
