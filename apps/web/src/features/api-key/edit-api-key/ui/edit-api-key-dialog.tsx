'use client';

import type { UseFormReturn } from 'react-hook-form';
import { Button } from '@statter/ui/components/button';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@statter/ui/components/dialog';
import { FieldLabel } from '@statter/ui/components/field-label';
import { Input } from '@statter/ui/components/input';
import type { ApiKeyScope, UpdateApiKeyForm } from '@/entities/api-key';
import { ApiKeyScopePicker } from '../../shared/ui/api-key-scope-picker';

interface EditApiKeyDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  form: UseFormReturn<UpdateApiKeyForm>;
  onSubmit: () => void;
  isSubmitting: boolean;
}

const EditApiKeyDialog = ({
  open,
  onOpenChange,
  form,
  onSubmit,
  isSubmitting,
}: EditApiKeyDialogProps) => {
  const scopes = form.watch('scopes');
  const nameError = form.formState.errors.name?.message;
  const scopesError = form.formState.errors.scopes?.message;

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="grid-rows-[auto_minmax(0,1fr)_auto] sm:max-w-2xl">
        <DialogHeader>
          <DialogTitle>Edit API key</DialogTitle>
          <DialogDescription>
            The token stays the same — only its name and scopes change.
          </DialogDescription>
        </DialogHeader>

        <form
          id="edit-api-key-form"
          className="flex min-h-0 flex-col gap-5 overflow-y-auto px-6 py-5"
          onSubmit={(event) => {
            event.preventDefault();
            onSubmit();
          }}
        >
          <div className="flex flex-col gap-1.5">
            <FieldLabel htmlFor="edit-api-key-name">Name</FieldLabel>
            <Input id="edit-api-key-name" autoFocus {...form.register('name')} />
            {nameError ? <p className="text-xs text-destructive">{nameError}</p> : null}
          </div>

          <div className="flex flex-col gap-1.5">
            <FieldLabel>Scopes</FieldLabel>
            <ApiKeyScopePicker
              value={scopes}
              error={scopesError}
              showPresets={false}
              onChange={(next: ApiKeyScope[]) =>
                // Validate on change only after a failed submit (see the create dialog).
                form.setValue('scopes', next, {
                  shouldDirty: true,
                  shouldValidate: form.formState.isSubmitted,
                })
              }
            />
          </div>
        </form>

        <DialogFooter>
          <Button variant="outline" onClick={() => onOpenChange(false)}>
            Cancel
          </Button>
          <Button type="submit" form="edit-api-key-form" disabled={isSubmitting}>
            {isSubmitting ? 'Saving...' : 'Save changes'}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
};

export { EditApiKeyDialog };
