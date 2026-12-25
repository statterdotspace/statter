'use client';

import type { FormEventHandler } from 'react';
import type { UseFormReturn } from 'react-hook-form';
import type { CreateMaintenanceWindowForm } from '@/entities/maintenance-window';
import { Button } from '@statter/ui/components/button';
import { DialogFooter } from '@statter/ui/components/dialog';
import { MaintenancePreviewCard } from './maintenance-preview-card';
import { MaintenanceWindowFormFields } from './maintenance-window-form-fields';

interface MaintenanceWindowFormProps {
  form: UseFormReturn<CreateMaintenanceWindowForm>;
  idPrefix: string;
  formId: string;
  onSubmit: FormEventHandler<HTMLFormElement>;
  onCancel: () => void;
  submitLabel: string;
  submittingLabel: string;
  isSubmitting: boolean;
}

/** Fields on the left, the live preview on the right — the same frame as the monitor dialog. */
const MaintenanceWindowForm = ({
  form,
  idPrefix,
  formId,
  onSubmit,
  onCancel,
  submitLabel,
  submittingLabel,
  isSubmitting,
}: MaintenanceWindowFormProps) => (
  <>
    <form
      id={formId}
      onSubmit={onSubmit}
      className="grid gap-x-6 gap-y-5 px-6 py-5 md:grid-cols-[minmax(0,1fr)_22rem]"
    >
      <div className="flex flex-col gap-4">
        <MaintenanceWindowFormFields form={form} idPrefix={idPrefix} />
      </div>
      <aside className="flex flex-col gap-4">
        <MaintenancePreviewCard form={form} />
      </aside>
    </form>

    <DialogFooter>
      <Button type="button" variant="outline" onClick={onCancel}>
        Cancel
      </Button>
      <Button type="submit" form={formId} disabled={isSubmitting}>
        {isSubmitting ? submittingLabel : submitLabel}
      </Button>
    </DialogFooter>
  </>
);

export { MaintenanceWindowForm };
