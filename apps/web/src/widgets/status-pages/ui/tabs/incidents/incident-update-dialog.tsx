'use client';

import { Controller } from 'react-hook-form';
import { ChevronRight } from 'lucide-react';
import { INCIDENT_STATUS_FLOW, INCIDENT_STATUS_LABEL } from '@/entities/status-page';
import type { StatusPageComponent } from '@/entities/status-page';
import { IncidentPreviewCard, useStatusPageIncidents } from '@/features/status-page';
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
  components: StatusPageComponent[];
}

const IncidentUpdateDialog = ({ incidents, components }: IncidentUpdateDialogProps) => {
  const values = incidents.updateForm.watch();
  const incident = incidents.activeIncident;

  return (
    <Dialog
      open={Boolean(incidents.activeIncident)}
      onOpenChange={(open) => {
        if (!open) incidents.closeUpdate();
      }}
    >
      <DialogContent className="max-h-[90vh] overflow-y-auto sm:max-w-4xl">
        <DialogHeader className="pb-4">
          <DialogTitle className="flex items-center gap-2 text-base">
            <span className="font-normal text-muted-foreground">
              {incident?.title ?? 'Incident'}
            </span>
            <ChevronRight className="size-4 text-muted-foreground/60" aria-hidden />
            Post an update
          </DialogTitle>
        </DialogHeader>

        <form
          id="incident-update-form"
          className="grid gap-x-6 gap-y-5 px-6 py-5 md:grid-cols-[minmax(0,1fr)_22rem]"
          onSubmit={incidents.handleAddUpdate}
        >
          <div className="flex flex-col gap-3">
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
          </div>

          {incident ? (
            <aside className="flex flex-col gap-4">
              <IncidentPreviewCard
                title={incident.title}
                status={values.status}
                impact={incident.impact}
                body={values.body}
                componentNames={components
                  .filter((component) => incident.componentIds.includes(component.id))
                  .map((component) => component.name)}
                notifySubscribers={values.notifySubscribers}
              />
            </aside>
          ) : null}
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
