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
import { Input } from '@statter/ui/components/input';
import { FieldLabel } from '@statter/ui/components/field-label';
import { cn } from '@statter/ui/lib/utils';
import { TAG_COLORS } from '@/entities/tag';
import type { UpdateTagForm } from '@/entities/tag';
import { TAG_COLOR_CLASSES } from '@/entities/tag/model/schemas';

interface EditTagDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  form: UseFormReturn<UpdateTagForm>;
  onSubmit: () => void;
  isSubmitting: boolean;
}

const EditTagDialog = ({
  open,
  onOpenChange,
  form,
  onSubmit,
  isSubmitting,
}: EditTagDialogProps) => {
  const color = form.watch('color');
  const nameError = form.formState.errors.name?.message;

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-sm">
        <DialogHeader>
          <DialogTitle>Edit tag</DialogTitle>
          <DialogDescription>Rename the tag or change its colour.</DialogDescription>
        </DialogHeader>

        <form
          id="edit-tag-form"
          className="flex flex-col gap-4 px-6 py-5"
          onSubmit={(event) => {
            event.preventDefault();
            void onSubmit();
          }}
        >
          <div className="flex flex-col gap-1.5">
            <FieldLabel htmlFor="edit-tag-name">Name</FieldLabel>
            <Input id="edit-tag-name" placeholder="billing" autoFocus {...form.register('name')} />
            {nameError ? <p className="text-xs text-destructive">{nameError}</p> : null}
          </div>

          <div className="flex flex-col gap-1.5">
            <FieldLabel htmlFor="edit-tag-color">Color (optional)</FieldLabel>
            <div className="flex flex-wrap items-center gap-2">
              {TAG_COLORS.map((swatch) => {
                const selected = color === swatch.value;
                return (
                  <Button
                    key={swatch.value}
                    type="button"
                    aria-label={swatch.label}
                    aria-pressed={selected}
                    className={cn(
                      'rounded-md border px-2.5 py-0.5 h-7 text-sm font-medium transition',
                      selected && 'ring ring-offset-background',
                      TAG_COLOR_CLASSES[swatch.value]
                    )}
                    onClick={() =>
                      form.setValue('color', selected ? '' : swatch.value, { shouldDirty: true })
                    }
                  >
                    {swatch.label}
                  </Button>
                );
              })}
            </div>
          </div>
        </form>

        <DialogFooter>
          <Button variant="outline" onClick={() => onOpenChange(false)}>
            Cancel
          </Button>
          <Button type="submit" form="edit-tag-form" disabled={isSubmitting}>
            {isSubmitting ? 'Saving...' : 'Save changes'}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
};

export { EditTagDialog };
