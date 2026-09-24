'use client';

import type { CSSProperties } from 'react';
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
import type { Tag } from '@/entities/tag';
import { useCreateTag } from '../model/use-create-tag';

interface CreateTagDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  defaultName?: string;
  onCreated?: (tag: Tag) => void;
}

const CreateTagDialog = ({ open, onOpenChange, defaultName, onCreated }: CreateTagDialogProps) => {
  const { form, submit, isSubmitting } = useCreateTag({
    defaultName,
    onCreated: (tag) => {
      onCreated?.(tag);
      onOpenChange(false);
    },
  });

  const color = form.watch('color');
  const nameError = form.formState.errors.name?.message;

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-sm">
        <DialogHeader>
          <DialogTitle>Create tag</DialogTitle>
          <DialogDescription>
            Tags group monitors and let notification rules target them.
          </DialogDescription>
        </DialogHeader>

        <form
          id="create-tag-form"
          className="flex flex-col gap-4 px-6 py-5"
          onSubmit={(event) => {
            event.preventDefault();
            void submit();
          }}
        >
          <div className="flex flex-col gap-1.5">
            <FieldLabel htmlFor="create-tag-name">Name</FieldLabel>
            <Input
              id="create-tag-name"
              placeholder="billing"
              autoFocus
              {...form.register('name')}
            />
            {nameError ? <p className="text-xs text-destructive">{nameError}</p> : null}
          </div>

          <div className="flex flex-col gap-1.5">
            <FieldLabel htmlFor="create-tag-color">Color (optional)</FieldLabel>
            <div className="flex flex-wrap items-center gap-2">
              {TAG_COLORS.map((swatch) => {
                const selected = color === swatch.value;
                return (
                  <Button
                    key={swatch.value}
                    type="button"
                    aria-label={swatch.name}
                    aria-pressed={selected}
                    className={cn(
                      'rounded-md border px-2.5 py-0.5 h-7 text-sm font-medium transition',
                      selected && 'ring ring-offset-background'
                    )}
                    style={{
                      color: swatch.value,
                      backgroundColor: `${swatch.value}1f`,
                      borderColor: selected ? swatch.value : `${swatch.value}40`,
                      ...(selected ? ({ '--tw-ring-color': swatch.value } as CSSProperties) : {}),
                    }}
                    onClick={() =>
                      form.setValue('color', selected ? '' : swatch.value, { shouldDirty: true })
                    }
                  >
                    {swatch.name}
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
          <Button type="submit" form="create-tag-form" disabled={isSubmitting}>
            {isSubmitting ? 'Creating...' : 'Create tag'}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
};

export { CreateTagDialog };
