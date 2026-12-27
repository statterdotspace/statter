// SPDX-License-Identifier: LicenseRef-Statter-Proprietary
'use client';

import type { UseFormReturn } from 'react-hook-form';
import {
  CircleCheck,
  Filter,
  Globe,
  Hand,
  Lock,
  MessageSquare,
  Tag,
  TriangleAlert,
} from 'lucide-react';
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
import { pluralize } from '@/proprietary/entities/integration';
import type {
  ExternalContainer,
  ExternalOption,
  IntegrationConnection,
  IntegrationTarget,
  IntegrationTargetForm,
} from '@/proprietary/entities/integration';
import { ProviderDialogTitle } from '../../shared/ui/provider-dialog-title';
import { IntegrationScene } from '../../shared/ui/integration-scene';
import {
  FieldError,
  FormNotice,
  FormSection,
  IntegrationPreviewCard,
  PreviewBadge,
  PreviewRow,
  SwitchRow,
} from '../../shared/ui/integration-preview-card';
import type { useConfigureIntegrationTarget } from '../model/use-configure-integration-target';

type TargetPreview = ReturnType<typeof useConfigureIntegrationTarget>['preview'];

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
  isLoadingLabels: boolean;
  preview: TargetPreview;
  onSubmit: () => void;
  isSubmitting: boolean;
}

const TargetPreviewCard = ({
  preview,
  containerLabel,
}: {
  preview: TargetPreview;
  containerLabel: string;
}) => {
  const where = preview.containerName ?? `the ${containerLabel.toLowerCase()} you pick`;
  const labels = [
    ...preview.labels.always,
    ...preview.labels.bySeverity.map(
      ({ severity, label }) => `${label} (${incidentSeverityLabel[severity]})`
    ),
  ];

  return (
    <IntegrationPreviewCard
      scene={
        <IntegrationScene
          variant="target"
          provider={preview.provider}
          routed={preview.isRouted}
          labelCount={labels.length}
          enabled={preview.enabled}
        />
      }
      badge={
        preview.enabled ? null : (
          <PreviewBadge>
            <span className="size-1.5 rounded-full bg-muted-foreground/50" aria-hidden />
            Disabled
          </PreviewBadge>
        )
      }
      title={preview.title || `New ${containerLabel.toLowerCase()} target`}
      subtitle={preview.containerName && preview.title !== preview.containerName ? where : null}
    >
      {!preview.enabled ? (
        <PreviewRow icon={TriangleAlert} tone="warning">
          Disabled — nothing is filed here, not even by hand, until you turn it back on.
        </PreviewRow>
      ) : preview.isLoadingRules ? (
        <PreviewRow icon={Filter}>Checking which routing rules file here…</PreviewRow>
      ) : preview.when ? (
        <PreviewRow icon={Filter}>
          <span className="text-foreground">{preview.when}</span> → an issue is filed in{' '}
          <span className="text-foreground">{where}</span>
          {preview.ruleNames.length > 1
            ? `, plus ${pluralize(preview.ruleNames.length - 1, 'more rule')}`
            : ''}
          .
        </PreviewRow>
      ) : (
        <PreviewRow icon={Hand} tone="warning">
          No routing rule files here: issues go to <span className="text-foreground">{where}</span>{' '}
          only when someone files one from an incident.
        </PreviewRow>
      )}
      <PreviewRow icon={Tag}>
        {labels.length ? (
          <>
            Labelled <span className="text-foreground">{labels.join(', ')}</span>.
          </>
        ) : (
          'No labels.'
        )}
      </PreviewRow>
      <PreviewRow icon={preview.behaviour.length > 1 ? MessageSquare : CircleCheck}>
        Afterwards the issue is {preview.behaviour.join(', ')}.
      </PreviewRow>
    </IntegrationPreviewCard>
  );
};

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
  isLoadingLabels,
  preview,
  onSubmit,
  isSubmitting,
}: IntegrationTargetDialogProps) => {
  const containerError = form.formState.errors.containerId?.message;
  const labelChoices = labelOptions.map((option) => ({ value: option.id, label: option.name }));
  const lowerLabel = containerLabel.toLowerCase();

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-h-[90vh] overflow-y-auto sm:max-w-4xl">
        <DialogHeader>
          <ProviderDialogTitle provider={connection?.provider ?? null}>
            {target ? 'Edit target' : 'Add a target'}
          </ProviderDialogTitle>
          <DialogDescription>
            A target is the {lowerLabel} incidents are filed into, plus what is kept in sync
            afterwards. Routing rules under Alerting decide which incidents reach it.
          </DialogDescription>
        </DialogHeader>

        <form
          id="integration-target-form"
          noValidate
          className="grid gap-x-6 gap-y-5 px-6 py-5 md:grid-cols-[minmax(0,1fr)_20rem]"
          onSubmit={(event) => {
            event.preventDefault();
            onSubmit();
          }}
        >
          <div className="flex min-w-0 flex-col gap-6">
            <FormSection step={1} title="Where" description={`The ${lowerLabel} issues go to.`}>
              <div className="flex flex-col gap-1.5">
                <FieldLabel htmlFor="target-container">{containerLabel}</FieldLabel>
                {target ? (
                  <Input
                    id="target-container"
                    readOnly
                    value={target.containerName ?? target.containerId}
                    aria-describedby="target-container-hint"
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
                    placeholder={isLoadingContainers ? 'Loading…' : `Pick a ${lowerLabel}`}
                    searchPlaceholder="Search"
                    className="w-full"
                  />
                )}
                <p id="target-container-hint" className="text-xs text-muted-foreground">
                  {target
                    ? `The ${lowerLabel} can't be changed — add another target instead.`
                    : connection?.groups.length
                      ? `Showing projects of: ${connection.groups.join(', ')}`
                      : `Only ${lowerLabel === 'repository' ? 'repositories' : `${lowerLabel}s`} the connection can access are listed.`}
                </p>
                <FieldError id="target-container-error">{containerError}</FieldError>
              </div>

              {isPublicContainer ? (
                <FormNotice icon={TriangleAlert}>
                  This repository is public: anyone can read the issues Statter files there,
                  including monitor names. Error details stay off; mirrored comments are visible to
                  everyone.
                </FormNotice>
              ) : null}

              <div className="flex flex-col gap-1.5">
                <FieldLabel htmlFor="target-name" hint="How rules and incidents refer to it.">
                  Name
                </FieldLabel>
                <Input
                  id="target-name"
                  placeholder={`Defaults to the ${lowerLabel}`}
                  {...form.register('name')}
                />
              </div>
            </FormSection>

            <FormSection
              step={2}
              title="Labels"
              description="Added to every issue filed here; pick existing ones or type a new name."
            >
              <MultiSelect
                options={labelChoices}
                value={values.labels}
                onValueChange={(next) => set('labels', next)}
                onCreateOption={(query) => set('labels', [...values.labels, query.trim()])}
                placeholder={isLoadingLabels ? 'Loading labels…' : 'No labels'}
              />
              <fieldset className="flex flex-col gap-2">
                <legend className="mb-1 text-xs text-muted-foreground">
                  One extra label per severity (optional)
                </legend>
                {incidentSeverityOptions.map((severity) => (
                  <div key={severity} className="grid grid-cols-[64px_1fr] items-center gap-3">
                    <span className="text-sm text-foreground">
                      {incidentSeverityLabel[severity]}
                    </span>
                    <Combobox
                      options={labelChoices}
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
            </FormSection>

            <FormSection
              step={3}
              title="After it is filed"
              description="What Statter keeps doing with the issue while the incident is open."
            >
              <SwitchRow
                title="Mirror updates as comments"
                description="Acknowledgements, comments, severity and assignee changes. Internal notes are never sent."
                control={
                  <Switch
                    checked={values.syncComments}
                    onCheckedChange={(checked) => set('syncComments', checked)}
                  />
                }
              />
              <SwitchRow
                title="Include error details"
                description={
                  isPublicContainer
                    ? 'Unavailable: the repository is public.'
                    : 'The check’s error text, which can reveal hostnames and internals.'
                }
                control={
                  <Switch
                    checked={values.includeErrorDetails}
                    disabled={isPublicContainer}
                    onCheckedChange={(checked) => set('includeErrorDetails', checked)}
                  />
                }
              />
              <SwitchRow
                title="Close the issue on resolve"
                description="Otherwise Statter only comments that the incident is resolved."
                control={
                  <Switch
                    checked={values.onResolve === 'close'}
                    onCheckedChange={(checked) => set('onResolve', checked ? 'close' : 'comment')}
                  />
                }
              />
              <SwitchRow
                title="Reuse the open issue of a flapping monitor"
                description="Comment on the monitor’s still-open issue instead of filing a new one."
                control={
                  <Switch
                    checked={values.reuseOpenIssueForMonitor}
                    onCheckedChange={(checked) => set('reuseOpenIssueForMonitor', checked)}
                  />
                }
              />
            </FormSection>

            <FormSection
              step={4}
              title={target ? 'Status' : 'Routing'}
              description={
                target
                  ? 'Edit the routing rules that file here under Alerting → Rules.'
                  : 'Without a rule, issues are only filed by hand from an incident.'
              }
            >
              {target ? (
                <SwitchRow
                  title="Enabled"
                  description="A disabled target is skipped by rules and hidden from “Create issue”."
                  control={
                    <Switch
                      checked={values.enabled}
                      onCheckedChange={(checked) => set('enabled', checked)}
                    />
                  }
                />
              ) : (
                <SwitchRow
                  title="File SEV-1 and SEV-2 incidents here"
                  description="Adds a routing rule for it, which you can change later under Alerting."
                  control={
                    <Switch
                      checked={values.createRule}
                      onCheckedChange={(checked) => set('createRule', checked)}
                    />
                  }
                />
              )}
            </FormSection>
          </div>

          <TargetPreviewCard preview={preview} containerLabel={containerLabel} />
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
