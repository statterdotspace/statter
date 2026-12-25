'use client';

import {
  INCIDENT_IMPACT_LABEL,
  INCIDENT_STATUS_FLOW,
  INCIDENT_STATUS_LABEL,
} from '@/entities/status-page';
import { IncidentPreviewCard, useStatusPageIncidents } from '@/features/status-page';
import { Button } from '@statter/ui/components/button';
import { Checkbox } from '@statter/ui/components/checkbox';
import {
  Dialog,
  DialogContent,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@statter/ui/components/dialog';
import { Input } from '@statter/ui/components/input';
import { Label } from '@statter/ui/components/label';
import {
  Select,
  SelectContent,
  SelectGroup,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@statter/ui/components/select';
import { ChevronRight, Megaphone } from 'lucide-react';
import { Switch } from '@statter/ui/components/switch';
import { Textarea } from '@statter/ui/components/textarea';
import type { StatusPageComponent } from '@/entities/status-page';

interface CreateIncidentDialogProps {
  incidents: Pick<
    ReturnType<typeof useStatusPageIncidents>,
    | 'isCreateOpen'
    | 'handleCreateOpenChange'
    | 'handleCreate'
    | 'createForm'
    | 'isCreating'
    | 'source'
  >;
  components: StatusPageComponent[];
}

const CreateIncidentDialog = ({ incidents, components }: CreateIncidentDialogProps) => {
  const values = incidents.createForm.watch();

  return (
    <Dialog open={incidents.isCreateOpen} onOpenChange={incidents.handleCreateOpenChange}>
      <DialogContent className="max-h-[90vh] overflow-y-auto sm:max-w-4xl">
        <DialogHeader className="pb-4">
          <DialogTitle className="flex items-center gap-2 text-base">
            <span className="font-normal text-muted-foreground">Incidents</span>
            <ChevronRight className="size-4 text-muted-foreground/60" aria-hidden />
            Publish an incident
          </DialogTitle>
        </DialogHeader>

        <form
          id="create-incident-form"
          className="grid gap-x-6 gap-y-5 px-6 py-5 md:grid-cols-[minmax(0,1fr)_22rem]"
          onSubmit={incidents.handleCreate}
        >
          <div className="flex flex-col gap-3">
            {incidents.source ? (
              <div className="bg-muted/40 text-muted-foreground flex items-start gap-2 rounded-lg border p-3 text-xs">
                <Megaphone className="text-foreground mt-0.5 size-3.5 shrink-0" />
                <span>
                  Drafted from the incident Statter detected on{' '}
                  <span className="text-foreground font-medium">
                    {incidents.source.monitorName}
                  </span>
                  . Edit anything before it goes out — the two stay linked.
                </span>
              </div>
            ) : null}

            <div className="flex flex-col gap-1">
              <Label htmlFor="incident-title">Title</Label>
              <Input
                id="incident-title"
                placeholder="Elevated API error rates"
                {...incidents.createForm.register('title')}
              />
              {incidents.createForm.formState.errors.title ? (
                <p className="text-destructive text-xs">
                  {incidents.createForm.formState.errors.title.message}
                </p>
              ) : null}
            </div>

            <div className="grid gap-3 sm:grid-cols-2">
              <div className="flex flex-col gap-1">
                <Label htmlFor="incident-status">Stage</Label>
                <Select
                  id="incident-status"
                  items={Object.fromEntries(
                    INCIDENT_STATUS_FLOW.map((status) => [status, INCIDENT_STATUS_LABEL[status]])
                  )}
                  value={incidents.createForm.watch('status')}
                  onValueChange={(value) =>
                    value !== null &&
                    incidents.createForm.setValue('status', value, { shouldDirty: true })
                  }
                >
                  <SelectTrigger>
                    <SelectValue placeholder="Select a stage" />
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
              </div>

              <div className="flex flex-col gap-1">
                <Label htmlFor="incident-impact">Impact</Label>
                <Select
                  id="incident-impact"
                  items={Object.fromEntries(
                    (['none', 'minor', 'major', 'critical'] as const).map((impact) => [
                      impact,
                      INCIDENT_IMPACT_LABEL[impact],
                    ])
                  )}
                  value={incidents.createForm.watch('impact')}
                  onValueChange={(value) =>
                    value !== null &&
                    incidents.createForm.setValue('impact', value, { shouldDirty: true })
                  }
                >
                  <SelectTrigger>
                    <SelectValue placeholder="Select an impact" />
                  </SelectTrigger>
                  <SelectContent
                    alignItemWithTrigger={false}
                    align="start"
                    side="bottom"
                    sideOffset={4}
                  >
                    <SelectGroup>
                      {(['none', 'minor', 'major', 'critical'] as const).map((impact) => (
                        <SelectItem key={impact} value={impact}>
                          {INCIDENT_IMPACT_LABEL[impact]}
                        </SelectItem>
                      ))}
                    </SelectGroup>
                  </SelectContent>
                </Select>
              </div>
            </div>

            {components.length > 0 ? (
              <div className="flex flex-col gap-1">
                <Label>Affected components</Label>
                <div className="flex max-h-40 flex-col gap-1 overflow-y-auto rounded-lg border p-2">
                  {components.map((component) => {
                    const selected = incidents.createForm.watch('componentIds');
                    const isChecked = selected.includes(component.id);

                    return (
                      <label
                        key={component.id}
                        className="hover:bg-muted/50 flex items-center gap-2 rounded px-2 py-1 text-sm"
                      >
                        <Checkbox
                          checked={isChecked}
                          onCheckedChange={(checked) =>
                            incidents.createForm.setValue(
                              'componentIds',
                              checked
                                ? [...selected, component.id]
                                : selected.filter((id) => id !== component.id)
                            )
                          }
                        />
                        {component.name}
                      </label>
                    );
                  })}
                </div>
                <p className="text-muted-foreground text-xs">
                  Selected components show this incident&apos;s impact until it is resolved.
                </p>
              </div>
            ) : null}

            <div className="flex flex-col gap-1">
              <Label htmlFor="incident-body">First update</Label>
              <Textarea
                id="incident-body"
                className="min-h-24"
                placeholder="We are investigating elevated error rates on the API."
                {...incidents.createForm.register('body')}
              />
              {incidents.createForm.formState.errors.body ? (
                <p className="text-destructive text-xs">
                  {incidents.createForm.formState.errors.body.message}
                </p>
              ) : null}
            </div>

            <label className="flex items-center justify-between gap-3 text-sm">
              <span>Notify subscribers</span>
              <Switch
                checked={incidents.createForm.watch('notifySubscribers')}
                onCheckedChange={(checked) =>
                  incidents.createForm.setValue('notifySubscribers', checked)
                }
              />
            </label>
          </div>

          <aside className="flex flex-col gap-4">
            <IncidentPreviewCard
              title={values.title}
              status={values.status}
              impact={values.impact}
              body={values.body}
              componentNames={components
                .filter((component) => values.componentIds.includes(component.id))
                .map((component) => component.name)}
              notifySubscribers={values.notifySubscribers}
            />
          </aside>
        </form>

        <DialogFooter>
          <Button variant="outline" onClick={() => incidents.handleCreateOpenChange(false)}>
            Cancel
          </Button>
          <Button type="submit" form="create-incident-form" disabled={incidents.isCreating}>
            {incidents.isCreating ? 'Publishing...' : 'Publish'}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
};

export { CreateIncidentDialog };
