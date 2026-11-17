'use client';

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
import {
  Select,
  SelectContent,
  SelectGroup,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@statter/ui/components/select';
import { API_KEY_EXPIRY_OPTIONS } from '@/entities/api-key';
import type { ApiKeyExpiryValue, ApiKeyScope, CreatedApiKey } from '@/entities/api-key';
import { ApiKeyScopePicker } from '../../shared/ui/api-key-scope-picker';
import { useCreateApiKey } from '../model/use-create-api-key';

interface CreateApiKeyDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onCreated?: (apiKey: CreatedApiKey) => void;
}

const expiryItems = Object.fromEntries(
  API_KEY_EXPIRY_OPTIONS.map((option) => [option.value, option.label])
);

const CreateApiKeyDialog = ({ open, onOpenChange, onCreated }: CreateApiKeyDialogProps) => {
  const { form, submit, isSubmitting } = useCreateApiKey({
    onCreated: (apiKey) => {
      onCreated?.(apiKey);
      onOpenChange(false);
    },
  });

  const scopes = form.watch('scopes');
  const expiry = form.watch('expiry');
  const nameError = form.formState.errors.name?.message;
  const scopesError = form.formState.errors.scopes?.message;

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="grid-rows-[auto_minmax(0,1fr)_auto] sm:max-w-2xl">
        <DialogHeader>
          <DialogTitle>Create API key</DialogTitle>
          <DialogDescription>
            The token is shown once, right after it is created. Store it in your secret manager — we
            only keep its hash.
          </DialogDescription>
        </DialogHeader>

        <form
          id="create-api-key-form"
          className="flex min-h-0 flex-col gap-5 overflow-y-auto px-6 py-5"
          onSubmit={(event) => {
            event.preventDefault();
            void submit();
          }}
        >
          <div className="grid gap-4 sm:grid-cols-2">
            <div className="flex flex-col gap-1.5">
              <FieldLabel htmlFor="create-api-key-name">Name</FieldLabel>
              <Input
                id="create-api-key-name"
                placeholder="Deploy pipeline"
                autoFocus
                {...form.register('name')}
              />
              {nameError ? <p className="text-xs text-destructive">{nameError}</p> : null}
            </div>

            <div className="flex flex-col gap-1.5">
              <FieldLabel
                htmlFor="create-api-key-expiry"
                hint="A key that expires limits the damage of a leak you never notice."
              >
                Expiry
              </FieldLabel>
              <Select
                items={expiryItems}
                value={expiry}
                onValueChange={(value) =>
                  form.setValue('expiry', value as ApiKeyExpiryValue, { shouldDirty: true })
                }
              >
                <SelectTrigger id="create-api-key-expiry" className="w-full">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectGroup>
                    {API_KEY_EXPIRY_OPTIONS.map((option) => (
                      <SelectItem key={option.value} value={option.value}>
                        {option.label}
                      </SelectItem>
                    ))}
                  </SelectGroup>
                </SelectContent>
              </Select>
            </div>
          </div>

          <div className="flex flex-col gap-1.5">
            <FieldLabel>Scopes</FieldLabel>
            <ApiKeyScopePicker
              value={scopes}
              error={scopesError}
              onChange={(next: ApiKeyScope[]) =>
                form.setValue('scopes', next, { shouldDirty: true, shouldValidate: true })
              }
            />
          </div>
        </form>

        <DialogFooter>
          <Button variant="outline" onClick={() => onOpenChange(false)}>
            Cancel
          </Button>
          <Button type="submit" form="create-api-key-form" disabled={isSubmitting}>
            {isSubmitting ? 'Creating...' : 'Create key'}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
};

export { CreateApiKeyDialog };
