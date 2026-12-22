// SPDX-License-Identifier: LicenseRef-Statter-Proprietary
'use client';

import type { UseFormReturn } from 'react-hook-form';
import { Globe, Lock, TriangleAlert } from 'lucide-react';
import { Button } from '@statter/ui/components/button';
import { Combobox } from '@statter/ui/components/combobox-select';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
} from '@statter/ui/components/dialog';
import { FieldLabel } from '@statter/ui/components/field-label';
import { Input } from '@statter/ui/components/input';
import { MultiSelect } from '@statter/ui/components/multi-select';
import { Switch } from '@statter/ui/components/switch';
import { incidentSeverityLabel, incidentSeverityOptions } from '@/entities/incident';
import { ProviderDialogTitle } from '../../shared/ui/provider-dialog-title';
import type {
  ExternalContainer,
  ExternalOption,
  IntegrationConnection,
  IntegrationTarget,
  IntegrationTargetForm,
} from '@/proprietary/entities/integration';

interface IntegrationTargetDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  connection: IntegrationConnection | null;
  target: IntegrationTarget | null;
  form: UseFormReturn<IntegrationTargetForm>;
  values: IntegrationTargetForm;
  onSetValue: <K extends keyof IntegrationTargetForm>(
    key: K,
    value: IntegrationTargetForm[K]
  ) => void;
  containerLabel: string;
  containers: ExternalContainer[];
  isLoadingContainers: boolean;
  isPublicContainer: boolean;
  onContainerSearch: (query: string) => void;
  labelOptions: ExternalOption[];
  onSubmit: () => void;
  isSubmitting: boolean;
}

const IntegrationTargetDialog = ({
  open,
  onOpenChange,
  connection,
  target,
  form,
  values,
  onSetValue: set,
  containerLabel,
  containers,
  isLoadingContainers,
  isPublicContainer,
  onContainerSearch,
  labelOptions,
  onSubmit,
  isSubmitting,
}: IntegrationTargetDialogProps) => {
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-h-[90vh] overflow-y-auto sm:max-w-xl">
        <DialogHeader>
          <ProviderDialogTitle provider={connection?.provider ?? null}>
            {target ? 'Edit target' : 'Add a target'}
          </ProviderDialogTitle>
          <DialogDescription>
            Where incidents are filed, and what is kept in sync afterwards. Routing rules decide
            which incidents end up here.
          </DialogDescription>
        </DialogHeader>

        <form
          id="integration-target-form"
          className="flex flex-col gap-5 px-6 py-5"
          onSubmit={(event) => {
            event.preventDefault();
            onSubmit();
          }}
        >
          <div className="flex flex-col gap-1.5">
            <FieldLabel htmlFor="target-container">{containerLabel}</FieldLabel>
            {target ? (
              <Input
                id="target-container"
                readOnly
                value={target.containerName ?? target.containerId}
              />
            ) : (
              <Combobox
                id="target-container"
                options={containers.map((option) => ({
                  value: option.id,
                  label: option.name,
                  icon:
                    option.isPrivate === false ? (
                      <Globe className="size-3.5" aria-label="Public" />
                    ) : (
                      <Lock className="size-3.5" aria-label="Private" />
                    ),
                }))}
                value={values.containerId || null}
                onValueChange={(value) => set('containerId', value)}
                onSearchChange={onContainerSearch}
                placeholder={
                  isLoadingContainers ? 'Loading…' : `Pick a ${containerLabel.toLowerCase()}`
                }
                searchPlaceholder="Search"
                className="w-full"
              />
            )}
            {connection?.groups.length ? (
              <p className="text-xs text-muted-foreground">
                Showing projects of: {connection.groups.join(', ')}
              </p>
            ) : null}
            {form.formState.errors.containerId?.message ? (
              <p className="text-xs text-destructive">
                {form.formState.errors.containerId.message}
              </p>
            ) : null}
          </div>

          {isPublicContainer ? (
            <p className="flex items-start gap-2 rounded-lg border border-amber-400/50 bg-amber-50 px-3 py-2 text-xs text-amber-700 dark:border-amber-400/30 dark:bg-amber-950/40 dark:text-amber-400">
              <TriangleAlert className="mt-0.5 size-3.5 shrink-0" />
              This repository is public: anyone can read the issues Statter files there, including
              monitor names. Error details stay off; mirrored comments are visible to everyone.
            </p>
          ) : null}

          <div className="flex flex-col gap-1.5">
            <FieldLabel htmlFor="target-name">Name</FieldLabel>
            <Input
              id="target-name"
              placeholder={`Defaults to the ${containerLabel.toLowerCase()}`}
              {...form.register('name')}
            />
          </div>

          <div className="flex flex-col gap-1.5">
            <FieldLabel hint="Added to every issue filed here.">Labels</FieldLabel>
            <MultiSelect
              options={labelOptions.map((option) => ({ value: option.id, label: option.name }))}
              value={values.labels}
              onValueChange={(next) => set('labels', next)}
              onCreateOption={(query) => set('labels', [...values.labels, query.trim()])}
              placeholder="No labels"
            />
          </div>

          <fieldset className="flex flex-col gap-2">
            <legend className="text-xs font-medium tracking-wide text-muted-foreground uppercase">
              Label per severity
            </legend>
            {incidentSeverityOptions.map((severity) => (
              <div key={severity} className="grid grid-cols-[80px_1fr] items-center gap-3">
                <span className="text-sm">{incidentSeverityLabel[severity]}</span>
                <Combobox
                  options={labelOptions.map((option) => ({
                    value: option.id,
                    label: option.name,
                  }))}
                  value={values.severityMapping[severity] ?? null}
                  onValueChange={(value) =>
                    set('severityMapping', { ...values.severityMapping, [severity]: value })
                  }
                  onCreate={(query) =>
                    set('severityMapping', {
                      ...values.severityMapping,
                      [severity]: query.trim(),
                    })
                  }
                  placeholder="Nothing extra"
                  className="w-full"
                />
              </div>
            ))}
          </fieldset>

          <div className="flex flex-col gap-3 border-t pt-4">
            <h3 className="text-xs font-medium tracking-wide text-muted-foreground uppercase">
              Sync behaviour
            </h3>
            <label className="flex items-center justify-between gap-4 text-sm">
              <span>
                <span className="block font-medium">Mirror updates as comments</span>
                <span className="block text-xs text-muted-foreground">
                  Acknowledgements, comments, severity and assignee changes. Internal notes are
                  never sent.
                </span>
              </span>
              <Switch
                checked={values.syncComments}
                onCheckedChange={(checked) => set('syncComments', checked)}
              />
            </label>

            <label className="flex items-center justify-between gap-4 text-sm">
              <span>
                <span className="block font-medium">Include error details</span>
                <span className="block text-xs text-muted-foreground">
                  The check&apos;s error text, which can reveal hostnames and internals. Never for
                  public repositories.
                </span>
              </span>
              <Switch
                checked={values.includeErrorDetails}
                disabled={isPublicContainer}
                onCheckedChange={(checked) => set('includeErrorDetails', checked)}
              />
            </label>

            <label className="flex items-center justify-between gap-4 text-sm">
              <span>
                <span className="block font-medium">Close the issue on resolve</span>
                <span className="block text-xs text-muted-foreground">
                  Otherwise Statter only comments that the incident is resolved.
                </span>
              </span>
              <Switch
                checked={values.onResolve === 'close'}
                onCheckedChange={(checked) => set('onResolve', checked ? 'close' : 'comment')}
              />
            </label>

            <label className="flex items-center justify-between gap-4 text-sm">
              <span>
                <span className="block font-medium">
                  Reuse the open issue of a flapping monitor
                </span>
                <span className="block text-xs text-muted-foreground">
                  Comment on the monitor&apos;s still-open issue instead of filing a new one.
                </span>
              </span>
              <Switch
                checked={values.reuseOpenIssueForMonitor}
                onCheckedChange={(checked) => set('reuseOpenIssueForMonitor', checked)}
              />
            </label>

            {target ? (
              <label className="flex items-center justify-between gap-4 text-sm">
                <span className="font-medium">Enabled</span>
                <Switch
                  checked={values.enabled}
                  onCheckedChange={(checked) => set('enabled', checked)}
                />
              </label>
            ) : (
              <label className="flex items-center justify-between gap-4 text-sm">
                <span>
                  <span className="block font-medium">File SEV-1 and SEV-2 incidents here</span>
                  <span className="block text-xs text-muted-foreground">
                    Adds a routing rule for it. Without a rule, issues are only filed by hand.
                  </span>
                </span>
                <Switch
                  checked={values.createRule}
                  onCheckedChange={(checked) => set('createRule', checked)}
                />
              </label>
            )}
          </div>
        </form>

        <DialogFooter>
          <Button variant="outline" onClick={() => onOpenChange(false)}>
            Cancel
          </Button>
          <Button type="submit" form="integration-target-form" disabled={isSubmitting}>
            {isSubmitting ? 'Saving…' : target ? 'Save changes' : 'Add target'}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
};

export { IntegrationTargetDialog };
